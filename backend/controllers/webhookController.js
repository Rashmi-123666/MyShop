
const crypto = require("crypto");
const axios = require("axios");

const db = require("../config/db");
const orderModel = require("../models/orderModel");

// Create or safely retry the same Razorpay refund request.
async function createRazorpayRefund(paymentId, amount, idempotencyKey) {
    const response = await axios.post(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`,
        { amount },
        {
            auth: {
                username: process.env.RAZORPAY_KEY_ID,
                password: process.env.RAZORPAY_KEY_SECRET
            },
            headers: {
                "Content-Type": "application/json",
                "X-Refund-Idempotency": idempotencyKey
            },
            timeout: 15000
        }
    );

    return response.data;
}

// Validate Razorpay's refund response.
function isValidRefund(refund, paymentId) {
    return (
        refund &&
        refund.id &&
        refund.payment_id === paymentId &&
        ["pending", "processed", "failed"].includes(refund.status)
    );
}

// Save a refund response without overwriting a newer webhook update.
async function saveRefundResponse(orderId, paymentId, refund) {
    let connection;
    let transactionActive = false;

    try {
        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionActive = true;

        const updateResult = await orderModel.updateRefundStatus(
            connection,
            orderId,
            refund.status,
            refund.id
        );

        if (updateResult.affectedRows !== 1) {
            // A refund webhook may have updated the row first.
            const orders = await orderModel.getOrderByRazorpayPaymentId(
                connection,
                paymentId
            );

            const currentOrder = orders[0];

            if (
                !currentOrder ||
                currentOrder.razorpay_refund_id !== refund.id ||
                !["pending", "processed", "failed"].includes(
                    currentOrder.refund_status
                )
            ) {
                throw new Error("Could not safely update refund status");
            }

            // Do not downgrade a status already updated by a webhook.
            await connection.commit();
            transactionActive = false;

            return currentOrder.refund_status;
        }

        await connection.commit();
        transactionActive = false;

        return refund.status;
    }
    catch (err) {
        if (connection && transactionActive) {
            try {
                await connection.rollback();
                transactionActive = false;
            }
            catch (rollbackError) {
                console.error("Refund response rollback error:", rollbackError);
            }
        }

        throw err;
    }
    finally {
        if (connection) {
            connection.release();
        }
    }
}

// Submit a refund or retry the same pending refund safely.
async function submitOrResumeRefund(order, payment, idempotencyKey) {
    if (!idempotencyKey) {
        throw new Error("Refund idempotency key is missing");
    }

    const refund = await createRazorpayRefund(
        payment.id,
        payment.amount,
        idempotencyKey
    );

    if (!isValidRefund(refund, payment.id)) {
        throw new Error("Invalid refund response from Razorpay");
    }

    return await saveRefundResponse(
        order.order_id,
        payment.id,
        refund
    );
}

async function handleRazorpayWebhook(req, res) {
    let connection;
    let transactionActive = false;

    try {
        // 1. Check webhook configuration.
        const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

        if (!webhookSecret) {
            console.error("Razorpay webhook secret is missing");

            return res.status(500).json({
                message: "Webhook configuration error"
            });
        }

        // 2. Verify the original request body and signature.
        const signature = req.get("X-Razorpay-Signature");

        if (
            !Buffer.isBuffer(req.body) ||
            !signature ||
            !/^[a-f0-9]{64}$/i.test(signature)
        ) {
            return res.status(400).json({
                message: "Invalid webhook request"
            });
        }

        const expectedSignature = crypto
            .createHmac("sha256", webhookSecret)
            .update(req.body)
            .digest();

        const receivedSignature = Buffer.from(signature, "hex");

        if (!crypto.timingSafeEqual(expectedSignature, receivedSignature)) {
            return res.status(400).json({
                message: "Invalid webhook signature"
            });
        }

        // 3. Parse JSON only after signature verification.
        const event = JSON.parse(req.body.toString("utf8"));

        // Process refund events separately.
        if (
            event.event === "refund.created" ||
            event.event === "refund.processed" ||
            event.event === "refund.failed"
        ) {
            return await handleRefundWebhook(event, res);
        }

        // Ignore events that MyShop does not process.
        if (event.event !== "payment.captured") {
            return res.status(200).json({
                message: "Event ignored"
            });
        }

        const payment = event.payload?.payment?.entity;

        if (
            !payment ||
            payment.status !== "captured" ||
            payment.captured !== true ||
            !payment.id ||
            !payment.order_id
        ) {
            return res.status(400).json({
                message: "Invalid payment details"
            });
        }

        // 4. Find and lock the corresponding MyShop order.
        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionActive = true;

        const orders = await orderModel.getOrderByRazorpayOrderId(
            connection,
            payment.order_id
        );

        if (orders.length === 0) {
            await connection.rollback();
            transactionActive = false;

            return res.status(404).json({
                message: "MyShop order not found"
            });
        }

        const order = orders[0];

        // 5. Handle duplicate payment notifications and refund recovery.
        if (order.payment_status === "paid") {
            if (order.razorpay_payment_id !== payment.id) {
                await connection.rollback();
                transactionActive = false;

                return res.status(409).json({
                    message: "Order already paid with another payment"
                });
            }

            // A previous refund request may have timed out.
            // Resume only if its status is still pending.
            if (order.refund_status === "pending") {
                if (
                    Math.round(Number(order.total_amount) * 100) !== payment.amount ||
                    payment.currency !== "INR"
                ) {
                    await connection.rollback();
                    transactionActive = false;

                    return res.status(400).json({
                        message: "Payment does not match MyShop order"
                    });
                }

                const idempotencyKey = order.refund_idempotency_key;

                if (!idempotencyKey) {
                    await connection.rollback();
                    transactionActive = false;

                    console.error(
                        "Pending refund has no idempotency key:",
                        order.order_id
                    );

                    return res.status(500).json({
                        message: "Refund recovery information is missing"
                    });
                }

                await connection.rollback();
                transactionActive = false;

                const refundStatus = await submitOrResumeRefund(
                    order,
                    payment,
                    idempotencyKey
                );

                return res.status(200).json({
                    message: "Pending refund recovery checked successfully",
                    refund_status: refundStatus
                });
            }

            // Never automatically retry a processed or failed refund.
            if (order.refund_status) {
                await connection.rollback();
                transactionActive = false;

                return res.status(200).json({
                    message: "Refund already has a final or recorded status",
                    refund_status: order.refund_status
                });
            }

            await connection.rollback();
            transactionActive = false;

            return res.status(200).json({
                message: "Payment already processed"
            });
        }

        // Do not process a payment again if a refund is recorded.
        if (order.refund_status) {
            await connection.rollback();
            transactionActive = false;

            return res.status(200).json({
                message: "Refund already initiated or completed",
                refund_status: order.refund_status
            });
        }

        // 6. Validate the order and payment details.
        if (
            order.payment_method !== "ONLINE" ||
            order.payment_status !== "pending" ||
            Math.round(Number(order.total_amount) * 100) !== payment.amount ||
            payment.currency !== "INR"
        ) {
            await connection.rollback();
            transactionActive = false;

            return res.status(400).json({
                message: "Payment does not match MyShop order"
            });
        }

        // 7. Get the ordered products.
        const items = await orderModel.getOrderItems(
            connection,
            order.order_id
        );

        if (items.length === 0) {
            await connection.rollback();
            transactionActive = false;

            return res.status(400).json({
                message: "Order items not found"
            });
        }

        const productIds = items.map(item => item.product_id);

        const products = await orderModel.getProductsByIds(
            connection,
            productIds
        );

        // 8. Check stock availability.
        for (const item of items) {
            const product = products.find(
                p => Number(p.product_id) === Number(item.product_id)
            );

            if (!product || Number(product.stock) < Number(item.quantity)) {
                const idempotencyKey =
                    order.refund_idempotency_key ||
                    `myshop-order-${order.order_id}-refund-v1`;

                // Persist payment and refund information first.
                const prepareResult =
                    await orderModel.prepareOrderForRefund(
                        connection,
                        order.order_id,
                        payment.id,
                        idempotencyKey
                    );

                if (prepareResult.affectedRows !== 1) {
                    await connection.rollback();
                    transactionActive = false;

                    return res.status(409).json({
                        message: "Could not prepare order for refund"
                    });
                }

                // Commit before calling the external refund API.
                await connection.commit();
                transactionActive = false;

                const refundStatus = await submitOrResumeRefund(
                    order,
                    payment,
                    idempotencyKey
                );

                return res.status(200).json({
                    message: "Insufficient stock. Refund request submitted.",
                    refund_status: refundStatus
                });
            }
        }

        // 9. Mark the order as paid.
        const result = await orderModel.markOnlineOrderPaid(
            connection,
            order.order_id,
            payment.id
        );

        if (result.affectedRows !== 1) {
            await connection.rollback();
            transactionActive = false;

            return res.status(409).json({
                message: "Order could not be updated"
            });
        }

        // 10. Reduce product stock.
        for (const item of items) {
            const stockResult = await orderModel.reduceStock(
                connection,
                item.product_id,
                item.quantity
            );

            if (stockResult.affectedRows !== 1) {
                throw new Error("Insufficient stock while processing payment");
            }
        }

        await connection.commit();
        transactionActive = false;

        return res.status(200).json({
            message: "Payment confirmed successfully"
        });
    }
    catch (err) {
        if (connection && transactionActive) {
            try {
                await connection.rollback();
                transactionActive = false;
            }
            catch (rollbackError) {
                console.error("Webhook rollback error:", rollbackError);
            }
        }

        console.error("Razorpay Webhook Error:", err);

        return res.status(500).json({
            message: "Webhook processing failed"
        });
    }
    finally {
        if (connection) {
            connection.release();
        }
    }
}

async function handleRefundWebhook(event, res) {
    let connection;
    let transactionActive = false;

    try {
        const refund = event.payload?.refund?.entity;

        if (
            !refund ||
            !refund.id ||
            !refund.payment_id
        ) {
            return res.status(400).json({
                message: "Invalid refund details"
            });
        }

        const statusMap = {
            "refund.created": "pending",
            "refund.processed": "processed",
            "refund.failed": "failed"
        };

        const refundStatus = statusMap[event.event];

        if (!refundStatus) {
            return res.status(200).json({
                message: "Refund event ignored"
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionActive = true;

        // Find the order using the original Razorpay payment ID.
        const orders = await orderModel.getOrderByRazorpayPaymentId(
            connection,
            refund.payment_id
        );

        if (orders.length === 0) {
            await connection.rollback();
            transactionActive = false;

            return res.status(404).json({
                message: "MyShop order not found"
            });
        }

        const order = orders[0];

        // Prevent a different refund from overwriting this refund.
        if (
            order.razorpay_refund_id &&
            order.razorpay_refund_id !== refund.id
        ) {
            await connection.rollback();
            transactionActive = false;

            return res.status(409).json({
                message: "Refund ID mismatch"
            });
        }

        // Never downgrade an already processed refund.
        if (order.refund_status === "processed") {
            await connection.rollback();
            transactionActive = false;

            return res.status(200).json({
                message: "Refund already processed"
            });
        }

        const updateResult = await orderModel.updateRefundStatus(
            connection,
            order.order_id,
            refundStatus,
            refund.id
        );

        // A rejected update can be a stale event.
        if (updateResult.affectedRows !== 1) {
            await connection.rollback();
            transactionActive = false;

            return res.status(200).json({
                message: "Refund status was not changed",
                current_status: order.refund_status
            });
        }

        await connection.commit();
        transactionActive = false;

        return res.status(200).json({
            message: "Refund status updated successfully",
            refund_status: refundStatus
        });
    }
    catch (err) {
        if (connection && transactionActive) {
            try {
                await connection.rollback();
                transactionActive = false;
            }
            catch (rollbackError) {
                console.error("Refund rollback error:", rollbackError);
            }
        }

        console.error("Refund Webhook Error:", err);

        return res.status(500).json({
            message: "Refund webhook processing failed"
        });
    }
    finally {
        if (connection) {
            connection.release();
        }
    }
}

module.exports = {
    handleRazorpayWebhook,
    handleRefundWebhook
};
