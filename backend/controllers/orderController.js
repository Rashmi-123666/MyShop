const orderModel=require("../models/orderModel");
const db=require("../config/db");
const razorpay=require("../utils/razorpay");
const crypto = require("crypto");
async function placeOrder(req,res)
{
    let connection;
    try{
        const user_id=req.user.user_id;
        const {payment_method}=req.body;
        if(!["COD","ONLINE"].includes(payment_method))
        {
            return res.status(400).json({
                message:"Invalid payment method"
            });
        }

        if(payment_method=="ONLINE")
        {
            return res.status(400).json({
                message:"Online payment method is not available yet . Please choose cash on delivery. "
            });
        }
        connection=await db.getConnection();
        await connection.beginTransaction();
        const items=await orderModel.getCartItems(connection,user_id);

       

        if(items.length===0)
        {
            await connection.rollback();
            return res.status(400).json({
                message:"cart is empty"
            });
        }

        const productIds=items.map(
            item => item.product_id
        ); 

        const products=await orderModel.getProductsByIds(connection,productIds);
        
        for(const item of items)
        {
            const product=products.find(
                p => p.product_id===item.product_id
            );

            if(!product)
            {
                await connection.rollback();
                return res.status(404).json({
                    message:"product not found"
                });
            }

            if(product.stock < item.quantity)
            {
                await connection.rollback();
                return res.status(400).json({
                    message:"product is out of stock"
                });
            }
        }

        const order_id=await orderModel.createOrder(connection,user_id,payment_method);

         for(const item of items)
        {
            const product=products.find(
                p => p.product_id===item.product_id
            );

            await orderModel.addOrderItem(
                connection,
                order_id,
                item.product_id,
                item.quantity,
                product.price
            );

            const stockResult = await orderModel.reduceStock(
                connection,
                item.product_id,
                item.quantity
            );

            if(stockResult.affectedRows !== 1)
            {
                await connection.rollback();

                return res.status(409).json({
                    message:"Insufficient stock. Please update your cart."
                });
            }
        }

        await orderModel.clearCart(
            connection,
            user_id
        );

        await connection.commit();

        return res.status(201).json({
            message: "Order placed successfully",
            order_id: order_id
        });
    }
    catch(err)
    {
        console.error("Place Order Error:", err);

        if(connection)
        {
            await connection.rollback();
        }
        return res.status(500).json({
            message:"database error",
            error: err.message
        });
    }
    finally{
        if(connection)
        {
            connection.release();
        }
    }
}


async function getOrders(req,res)
{
    try{
        const user_id=req.user.user_id;
        const rows=await orderModel.getOrders(user_id);

        res.json(rows);
    }
    catch(err)
    {
        return res.status(500).json({
            message:"database error"
        });
    }
}

async function getOrderDetails(req,res)
{
    try{
        const order_id=req.params.id;
        const user_id=req.user.user_id;

        const rows=await orderModel.getOrderDetails(order_id,user_id);
        if(rows.length===0)
        {
            return res.status(404).json({
                message:"order details not found"
            });
        }

        res.json(rows);
    }
    catch(err)
    {
        return res.status(500).json({
            message:"database error"
        });
    }
}



async function createOnlineOrder(req,res)
{
    let connection;
    let transactionStarted = false;

    try{
        const user_id = req.user.user_id;

        connection = await db.getConnection();

        // 1. Get cart items
        const items = await orderModel.getCartItems(
            connection,
            user_id
        );

        if(items.length === 0)
        {
            return res.status(400).json({
                message:"Cart is empty"
            });
        }

        // 2. Get product details
        const productIds = items.map(
            item => item.product_id
        );

        const products = await orderModel.getProductsByIds(
            connection,
            productIds
        );

        let totalAmount = 0;

        // 3. Calculate cart total
        for(const item of items)
        {
            const product = products.find(
                p => Number(p.product_id) === Number(item.product_id)
            );

            if(!product)
            {
                return res.status(404).json({
                    message:"Product not found"
                });
            }

            if(product.stock < item.quantity)
            {
                return res.status(400).json({
                    message:"Product is out of stock"
                });
            }

            totalAmount += Number(product.price) * item.quantity;
        }

        if(!Number.isFinite(totalAmount) || totalAmount <= 0)
        {
            return res.status(400).json({
                message:"Invalid order amount"
            });
        }

        // 4. Create Razorpay order
        const amountInPaise = Math.round(totalAmount * 100);

        const options = {
            amount:amountInPaise,
            currency:"INR",
            receipt:"receipt_" + Date.now()
        };

        const razorpayOrder = await razorpay.orders.create(options);

        // 5. Save pending order in MyShop database
        await connection.beginTransaction();
        transactionStarted = true;

        const order_id = await orderModel.createOnlineOrderRecord(
            connection,
            user_id,
            totalAmount,
            razorpayOrder.id
        );

        // 6. Save order items
        for(const item of items)
        {
            const product = products.find(
                p => Number(p.product_id) === Number(item.product_id)
            );

            await orderModel.addOrderItem(
                connection,
                order_id,
                item.product_id,
                item.quantity,
                product.price
            );
        }

        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            message:"Razorpay order created successfully",
            order_id:order_id,
            razorpay_order:razorpayOrder
        });
    }
    catch(err)
    {
        console.error("Razorpay Order Error:",err);

        if(connection && transactionStarted)
        {
            await connection.rollback();
        }

        return res.status(500).json({
            message:"Unable to create online order"
        });
    }
    finally{
        if(connection)
        {
            connection.release();
        }
    }
}


async function verifyPayment(req, res)
{
    let connection;

    try{
        const user_id = req.user.user_id;

        const {
            order_id,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        } = req.body;

        // 1. Validate received details
        if(
            !order_id ||
            !razorpay_order_id ||
            !razorpay_payment_id ||
            !razorpay_signature
        )
        {
            return res.status(400).json({
                message:"Payment details are missing"
            });
        }

        // 2. Generate signature using Razorpay secret
        const generatedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(razorpay_order_id + "|" + razorpay_payment_id)
            .digest("hex");

        const receivedBuffer = Buffer.from(razorpay_signature);
        const generatedBuffer = Buffer.from(generatedSignature);

        if(
            receivedBuffer.length !== generatedBuffer.length ||
            !crypto.timingSafeEqual(receivedBuffer, generatedBuffer)
        )
        {
            return res.status(400).json({
                message:"Invalid payment signature"
            });
        }

        // 3. Fetch payment directly from Razorpay
        const payment = await razorpay.payments.fetch(
            razorpay_payment_id
        );

        if(
            payment.order_id !== razorpay_order_id ||
            payment.status !== "captured"
        )
        {
            return res.status(400).json({
                message:"Payment is not successfully captured"
            });
        }

        // 4. Connect to MyShop database
        connection = await db.getConnection();

        await connection.beginTransaction();

        // 5. Find the MyShop order
        const orders = await orderModel.getOrderById(
            connection,
            order_id
        );

        if(orders.length === 0)
        {
            await connection.rollback();

            return res.status(404).json({
                message:"MyShop order not found"
            });
        }

        const order = orders[0];
        // 6. Check order ownership and payment details
        if(
            Number(order.user_id) !== Number(user_id) ||
            order.payment_method !== "ONLINE" ||
            order.razorpay_order_id !== razorpay_order_id
        )
        {
            await connection.rollback();

            return res.status(400).json({
                message:"Invalid order details"
            });
        }

        // Handle payment already processed by webhook
        if(
            order.payment_status === "paid" &&
            order.razorpay_payment_id === razorpay_payment_id
        )
        {
            await connection.rollback();

            return res.status(200).json({
                message:"Payment already verified successfully",
                order_id:order_id,
                payment_status:"paid"
            });
        }

        // Reject other already-processed orders
        if(order.payment_status !== "pending")
        {
            await connection.rollback();

            return res.status(400).json({
                message:"Invalid or already processed order"
            });
        }

                // Prevent payment verification if a refund is already initiated
        if(order.refund_status)
        {
            await connection.rollback();

            return res.status(409).json({
                message:"This order is being refunded. Payment cannot be verified again."
            });
        }

        // 7. Verify payment amount
        const expectedAmount = Math.round(
            Number(order.total_amount) * 100
        );

       if(
            payment.amount !== expectedAmount ||
            payment.currency !== "INR"
        )
        {
            await connection.rollback();

            return res.status(400).json({
                message:"Payment amount or currency does not match order"
            });
        }

        // 8. Get ordered products
        const items = await orderModel.getOrderItems(
            connection,
            order_id
        );

        if(items.length === 0)
        {
            await connection.rollback();

            return res.status(400).json({
                message:"Order items not found"
            });
        }

        const productIds = items.map(
            item => item.product_id
        );

        const products = await orderModel.getProductsByIds(
            connection,
            productIds
        );

        // 9. Check available stock
        for(const item of items)
        {
            const product = products.find(
                p => Number(p.product_id) === Number(item.product_id)
            );

            if(!product || product.stock < item.quantity)
            {
                await connection.rollback();

                return res.status(400).json({
                    message:"Insufficient product stock"
                });
            }
        }

        // 10. Mark order as paid
        const result = await orderModel.markOnlineOrderPaid(
            connection,
            order_id,
            razorpay_payment_id
        );

        if(result.affectedRows !== 1)
        {
            await connection.rollback();

            return res.status(409).json({
                message:"Order already processed"
            });
        }

        // 11. Reduce product stock
        for(const item of items)
        {
            const stockResult = await orderModel.reduceStock(
                connection,
                item.product_id,
                item.quantity
            );

            if(stockResult.affectedRows !== 1)
            {
                await connection.rollback();

                return res.status(409).json({
                    message:"Insufficient stock. Please contact support."
                });
            }
        }

        // 12. Clear customer's cart
        await orderModel.clearCart(
            connection,
            user_id
        );

        // 13. Save all database changes
        await connection.commit();

        return res.status(200).json({
            message:"Payment verified and order placed successfully",
            order_id:order_id,
            payment_status:"paid"
        });
    }
    catch(err)
    {
        console.error("Payment Verification Error:",err);

        if(connection)
        {
            await connection.rollback();
        }

        return res.status(500).json({
            message:"Unable to verify payment"
        });
    }
    finally{
        if(connection)
        {
            connection.release();
        }
    }
}
module.exports={
    placeOrder,
    getOrders,
    getOrderDetails,
    createOnlineOrder,
    verifyPayment
};