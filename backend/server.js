
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const app = express();

// Import all routes first
const productRoutes = require("./routes/productRoutes");
const userRoutes = require("./routes/userRoutes");
const cartRoutes = require("./routes/cartRoutes");
const orderRoutes = require("./routes/orderRoutes");
const adminRoutes = require("./routes/adminRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const webhookRoutes = require("./routes/webhookRoutes");

app.use(cors());

app.use((req, res, next) => {
    console.log(`${req.method} ${req.url} - ${req.headers.origin}`);
    next();
});

// Webhook must come before express.json()
app.use("/webhooks", webhookRoutes);

app.use(express.json());

// Register other routes
app.use("/products", productRoutes);
app.use("/users", userRoutes);
app.use("/cart", cartRoutes);
app.use("/orders", orderRoutes);
app.use("/admin", adminRoutes);
app.use("/categories", categoryRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server started on port ${PORT}`);
});
