
const db = require("../config/db");
const orderModel = require("../models/orderModel");
const adminModel = require("../models/adminModel");

async function getAllOrders(req, res) {
    try {
        const rows = await orderModel.getAllOrders();
        return res.json(rows);
    } catch (err) {
        console.log("GET ALL ORDERS ERROR:", err);

        return res.status(500).json({
            message: "Database error"
        });
    }
}

async function updateOrderStatus(req, res) {
    let connection;
    let transactionStarted = false;

    try {
        const order_id = req.params.id;
        const { status } = req.body;

        const allowedStatus = [
            "Pending",
            "Processing",
            "Shipped",
            "Delivered",
            "Cancelled"
        ];

        if (!allowedStatus.includes(status)) {
            return res.status(400).json({
                message: "Invalid order status"
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // Lock the order row while checking and updating it.
        const [orders] = await connection.query(
            `SELECT
                order_id,
                status,
                payment_status,
                refund_status
             FROM orders
             WHERE order_id = ?
             FOR UPDATE`,
            [order_id]
        );

        if (orders.length === 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                message: "Order not found"
            });
        }

        const order = orders[0];

        const paymentStatus = String(
            order.payment_status || ""
        ).toLowerCase();

        const refundStatus = String(
            order.refund_status || ""
        ).toLowerCase();

        // Prevent changes to refunded or refund-pending orders.
        if (
            paymentStatus === "refunded" ||
            refundStatus === "pending" ||
            refundStatus === "processed"
        ) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                message:
                    "Order status cannot be changed because this payment is being refunded or has been refunded."
            });
        }

        const oldStatus = order.status;

        // Restore stock only when changing TO Cancelled.
        if (
            oldStatus !== "Cancelled" &&
            status === "Cancelled"
        ) {
            const items = await orderModel.getOrderItems(
                connection,
                order_id
            );

            for (const item of items) {
                await orderModel.restoreStock(
                    connection,
                    item.product_id,
                    item.quantity
                );
            }
        }

        const result = await orderModel.updateOrderStatus(
            connection,
            order_id,
            status
        );

        if (result.affectedRows === 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                message: "Order not found or status unchanged"
            });
        }

        await connection.commit();
        transactionStarted = false;

        return res.status(200).json({
            message: "Order status updated successfully"
        });
    } catch (err) {
        console.log("UPDATE ORDER STATUS ERROR:", err);

        if (connection && transactionStarted) {
            await connection.rollback();
            transactionStarted = false;
        }

        return res.status(500).json({
            message: "Database error"
        });
    } finally {
        if (connection) {
            connection.release();
        }
    }
}

async function updatePaymentStatus(req, res) {
    let connection;
    let transactionStarted = false;

    try {
        const order_id = req.params.id;
        const { payment_status } = req.body;

        const allowedPaymentStatus = ["pending", "paid"];

        if (!allowedPaymentStatus.includes(payment_status)) {
            return res.status(400).json({
                message: "Invalid payment status"
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        const [orders] = await connection.query(
            `SELECT
                order_id,
                status,
                payment_method,
                payment_status,
                refund_status
             FROM orders
             WHERE order_id = ?
             FOR UPDATE`,
            [order_id]
        );

        if (orders.length === 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                message: "Order not found"
            });
        }

        const order = orders[0];

        const currentPaymentStatus = String(
            order.payment_status || ""
        ).toLowerCase();

        const refundStatus = String(
            order.refund_status || ""
        ).toLowerCase();

        if (
            currentPaymentStatus === "refunded" ||
            refundStatus === "pending" ||
            refundStatus === "processed"
        ) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                message: "Payment status cannot be changed for a refunded or refund-pending order."
            });
        }

        if (order.payment_method !== "COD") {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                message: "Payment status can only be updated for COD orders"
            });
        }

        if (
            order.status === "Cancelled" &&
            payment_status === "paid"
        ) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                message: "Cancelled orders cannot be marked as paid"
            });
        }

        const result = await orderModel.updatePaymentStatus(
            connection,
            order_id,
            payment_status
        );

        if (result.affectedRows === 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                message: "Order not found or payment status unchanged"
            });
        }

        await connection.commit();
        transactionStarted = false;

        return res.status(200).json({
            message: "Payment status updated successfully"
        });
    } catch (err) {
        console.log("UPDATE PAYMENT STATUS ERROR:", err);

        if (connection && transactionStarted) {
            await connection.rollback();
            transactionStarted = false;
        }

        return res.status(500).json({
            message: "Internal server error"
        });
    } finally {
        if (connection) {
            connection.release();
        }
    }
}

async function getDashboard(req, res) {
    try {
        const totalUsers = await adminModel.getTotalUsers();
        const totalProducts = await adminModel.getTotalProducts();
        const totalCategories = await adminModel.getTotalCategories();
        const totalOrders = await adminModel.getTotalOrders();
        const totalRevenue = await adminModel.getTotalRevenue();

        return res.json({
            totalUsers,
            totalProducts,
            totalCategories,
            totalOrders,
            totalRevenue
        });
    } catch (err) {
        console.log("GET DASHBOARD ERROR:", err);

        return res.status(500).json({
            message: "Database error"
        });
    }
}

module.exports = {
    getAllOrders,
    updateOrderStatus,
    getDashboard,
    updatePaymentStatus
};
