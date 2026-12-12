
const db = require("../config/db");

// Get cart items for a user.
async function getCartItems(connection, user_id) {
    const [items] = await connection.query(
        "SELECT product_id, quantity FROM cart WHERE user_id = ?",
        [user_id]
    );

    return items;
}

// Get products and lock their rows.
async function getProductsByIds(connection, productIds) {
    if (!productIds || productIds.length === 0) {
        return [];
    }

    const [rows] = await connection.query(
        `SELECT product_id, price, stock
         FROM products
         WHERE product_id IN (?)
         FOR UPDATE`,
        [productIds]
    );

    return rows;
}

// Create a normal order.
async function createOrder(connection, user_id, payment_method) {
    const payment_status = "pending";

    const [result] = await connection.query(
        `INSERT INTO orders
         (user_id, payment_method, payment_status)
         VALUES (?, ?, ?)`,
        [user_id, payment_method, payment_status]
    );

    return result.insertId;
}

// Add an item to an order.
async function addOrderItem(
    connection,
    order_id,
    product_id,
    quantity,
    price
) {
    await connection.query(
        `INSERT INTO order_items
         (order_id, product_id, quantity, price)
         VALUES (?, ?, ?, ?)`,
        [order_id, product_id, quantity, price]
    );
}

// Reduce product stock safely.
async function reduceStock(connection, product_id, quantity) {
    const [result] = await connection.query(
        `UPDATE products
         SET stock = stock - ?
         WHERE product_id = ?
         AND stock >= ?`,
        [quantity, product_id, quantity]
    );

    return result;
}

// Clear the user's cart.
async function clearCart(connection, user_id) {
    await connection.query(
        "DELETE FROM cart WHERE user_id = ?",
        [user_id]
    );
}

// Get orders belonging to a user.
async function getOrders(user_id) {
    const [rows] = await db.query(
        `SELECT
            order_id,
            orderDate,
            status,
            payment_method,
            payment_status,
            total_amount,
            refund_status
         FROM orders
         WHERE user_id = ?
         ORDER BY orderDate DESC`,
        [user_id]
    );

    return rows;
}

// Get individual order details.
async function getOrderDetails(order_id, user_id) {
    const [rows] = await db.query(
        `SELECT
            o.order_id,
            o.orderDate,
            o.status,
            o.payment_method,
            o.payment_status,
            o.refund_status,
            o.total_amount,
            p.product_id,
            p.name,
            p.image_url,
            oi.price,
            oi.quantity
         FROM orders o
         INNER JOIN order_items oi
            ON o.order_id = oi.order_id
         INNER JOIN products p
            ON p.product_id = oi.product_id
         WHERE o.user_id = ?
         AND o.order_id = ?`,
        [user_id, order_id]
    );

    return rows;
}

// Get all orders for the admin.
async function getAllOrders() {
    const [rows] = await db.query(
        `SELECT
            u.user_id,
            u.name,
            o.order_id,
            o.orderDate,
            o.status,
            o.payment_method,
            o.payment_status,
            o.total_amount,
            o.refund_status
         FROM users u
         INNER JOIN orders o
            ON u.user_id = o.user_id
         ORDER BY o.orderDate DESC`
    );

    return rows;
}

// Update order status.
async function updateOrderStatus(connection, order_id, status) {
    const [result] = await connection.query(
        `UPDATE orders
         SET status = ?
         WHERE order_id = ?`,
        [status, order_id]
    );

    return result;
}

// Update payment status.
async function updatePaymentStatus(
    connection,
    order_id,
    payment_status
) {
    const [result] = await connection.query(
        `UPDATE orders
         SET payment_status = ?
         WHERE order_id = ?`,
        [payment_status, order_id]
    );

    return result;
}

// Get an order by its MyShop order ID.
async function getOrderById(connection, order_id) {
    const [rows] = await connection.query(
        `SELECT
            order_id,
            user_id,
            status,
            payment_method,
            payment_status,
            total_amount,
            razorpay_order_id,
            razorpay_payment_id,
            refund_status,
            razorpay_refund_id,
            refund_idempotency_key
         FROM orders
         WHERE order_id = ?
         FOR UPDATE`,
        [order_id]
    );

    return rows;
}

// Get items belonging to an order.
async function getOrderItems(connection, order_id) {
    const [rows] = await connection.query(
        `SELECT product_id, quantity
         FROM order_items
         WHERE order_id = ?`,
        [order_id]
    );

    return rows;
}

// Restore product stock.
async function restoreStock(connection, product_id, quantity) {
    const [result] = await connection.query(
        `UPDATE products
         SET stock = stock + ?
         WHERE product_id = ?`,
        [quantity, product_id]
    );

    return result;
}

// Create an online order record.
async function createOnlineOrderRecord(
    connection,
    user_id,
    totalAmount,
    razorpayOrderId
) {
    const [result] = await connection.query(
        `INSERT INTO orders
         (user_id, payment_method, payment_status,
          total_amount, razorpay_order_id)
         VALUES (?, ?, ?, ?, ?)`,
        [
            user_id,
            "ONLINE",
            "pending",
            totalAmount,
            razorpayOrderId
        ]
    );

    return result.insertId;
}

// Mark an online order as paid.
async function markOnlineOrderPaid(
    connection,
    order_id,
    payment_id
) {
    const [result] = await connection.query(
        `UPDATE orders
         SET payment_status = ?,
             razorpay_payment_id = ?
         WHERE order_id = ?
         AND payment_status = ?`,
        ["paid", payment_id, order_id, "pending"]
    );

    return result;
}

// Find an order using its Razorpay order ID.
async function getOrderByRazorpayOrderId(
    connection,
    razorpay_order_id
) {
    const [rows] = await connection.query(
        `SELECT
            order_id,
            user_id,
            payment_method,
            payment_status,
            total_amount,
            razorpay_order_id,
            razorpay_payment_id,
            refund_status,
            razorpay_refund_id,
            refund_idempotency_key
         FROM orders
         WHERE razorpay_order_id = ?
         FOR UPDATE`,
        [razorpay_order_id]
    );

    return rows;
}

// Update refund status and payment status.
async function updateRefundStatus(
    connection,
    order_id,
    refund_status,
    refund_id
) {
    const [result] = await connection.query(
        `UPDATE orders
         SET refund_status = ?,
             razorpay_refund_id = ?,
             payment_status =
                 CASE
                     WHEN ? = 'processed' THEN 'refunded'
                     ELSE payment_status
                 END
         WHERE order_id = ?
         AND (
             razorpay_refund_id IS NULL
             OR razorpay_refund_id = ?
         )
         AND (
             refund_status IS NULL
             OR refund_status = 'pending'
             OR refund_status = ?
         )`,
        [
            refund_status,
            refund_id,
            refund_status,
            order_id,
            refund_id,
            refund_status
        ]
    );

    return result;
}

// Save an idempotency key only if one does not already exist.
async function saveRefundIdempotencyKey(
    connection,
    order_id,
    idempotencyKey
) {
    const [result] = await connection.query(
        `UPDATE orders
         SET refund_idempotency_key = ?
         WHERE order_id = ?
         AND refund_idempotency_key IS NULL`,
        [idempotencyKey, order_id]
    );

    return result;
}

// Find an order using its Razorpay payment ID.
async function getOrderByRazorpayPaymentId(
    connection,
    payment_id
) {
    const [rows] = await connection.query(
        `SELECT
            order_id,
            payment_status,
            refund_status,
            razorpay_payment_id,
            razorpay_refund_id
         FROM orders
         WHERE razorpay_payment_id = ?
         FOR UPDATE`,
        [payment_id]
    );

    return rows;
}

// Prepare an order for refund processing.
async function prepareOrderForRefund(
    connection,
    order_id,
    payment_id,
    idempotencyKey
) {
    const [result] = await connection.query(
        `UPDATE orders
         SET payment_status = 'paid',
             razorpay_payment_id = ?,
             refund_status =
                 CASE
                     WHEN refund_status IN ('processed', 'failed')
                     THEN refund_status
                     ELSE 'pending'
                 END,
             refund_idempotency_key =
                 COALESCE(refund_idempotency_key, ?)
         WHERE order_id = ?
         AND payment_status = 'pending'
         AND (
             razorpay_payment_id IS NULL
             OR razorpay_payment_id = ?
         )`,
        [
            payment_id,
            idempotencyKey,
            order_id,
            payment_id
        ]
    );

    return result;
}

module.exports = {
    getCartItems,
    getProductsByIds,
    createOrder,
    addOrderItem,
    reduceStock,
    clearCart,
    getOrders,
    getOrderDetails,
    getAllOrders,
    updateOrderStatus,
    getOrderById,
    getOrderItems,
    restoreStock,
    updatePaymentStatus,
    createOnlineOrderRecord,
    markOnlineOrderPaid,
    getOrderByRazorpayOrderId,
    updateRefundStatus,
    getOrderByRazorpayPaymentId,
    saveRefundIdempotencyKey,
    prepareOrderForRefund
};
