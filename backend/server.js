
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

app.listen(5000, () => {
    console.log("Server started on port 5000");
});
