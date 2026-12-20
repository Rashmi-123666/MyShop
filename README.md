# MyShop – Full-Stack E-Commerce Website

Live Demo: https://my-shop-psi-ten.vercel.app/

GitHub Repository: https://github.com/Rashmi-123666/MyShop


MyShop is a full-stack e-commerce web application built using React, Node.js, Express.js, and a MySQL-compatible database. It allows customers to browse products, search and filter items, manage their shopping carts, and place orders. It also includes an admin dashboard for managing products, categories, and customer orders.

The application supports Cash on Delivery and online payments through Razorpay Test Mode.

## Features

### User Features
- User registration and login.
- Browse products and view product details.
- Search products by name.
- Filter products by category and price range.
- Sort products by price (low to high and high to low).
- Add products to the shopping cart.
- Update product quantities and remove cart items.
- Place orders through checkout.
- Choose Cash on Delivery or online payment.
- View personal order history.

### Admin Features
- Admin dashboard.
- Add, update, and manage products.
- Manage product categories.
- View customer orders.
- Update order status.
- View payment and refund status.
- Protected order management for refunded payments.

### Payment and Refund Management
- Integrated Razorpay in Test Mode.
- Online payment verification.
- Razorpay webhook integration.
- Automatic refund handling when the requested product stock is insufficient after payment capture.
- Refund status tracking: Pending, Processed, and Failed.
- Idempotency protection for refund requests.
- Database transactions for safer order and payment processing.

### Security
- Password hashing using bcrypt.
- JWT-based authentication.
- Protected routes using authentication middleware.
- Admin-only authorization.
- Backend input validation.
- Razorpay webhook signature verification.


## Homepage Screenshots

Explore the MyShop homepage:

<details>
<summary>View Homepage Screenshots</summary>

### 1. Homepage – Hero Section
![Homepage 1](screenshots/Home_Page_1.png)

### 2. Shop by Category
![Homepage 2](screenshots/Home_Page_2.png)

### 3. Featured Products
![Homepage 3](screenshots/Home_Page_3.png)

### 4. Recently Added Products
![Homepage 4](screenshots/Home_Page_4.png)

### 5. Why Shop With Us
![Homepage 5](screenshots/Home_Page_5.png)
</details>

## Products Page Screenshots

The Products page allows users to search, filter, sort and browse products.

### 1. Search, Filters and Sorting
![Products Page 1](screenshots/Products_Page_1.png)

### 2. Product Listing – Part 1
![Products Page 2](screenshots/Products_Page_2.png)

### 3. Product Listing – Part 2
![Products Page 3](screenshots/Products_Page_3.png)

## Cart Page Screenshot

The Cart page allows users to review selected products, update quantities and check the total amount before checkout.

![Cart Page](screenshots/Cart_Page_1.png)

## Checkout Page Screenshots

The Checkout page allows users to enter delivery details, choose a payment method and review their order before placing it.

### 1. Customer Details

![Checkout Page 1](screenshots/Checkout_Page_1.png)

### 2. Payment Method

![Checkout Page 2](screenshots/Checkout_Page_2.png)

### 3. Order Summary

![Checkout Page 3](screenshots/Checkout_Page_3.png)

## Orders Page Screenshots

The Orders page allows users to view their purchase history, track order status, check payment status and view individual order details.

### 1. My Orders – Order History

![My Orders Page](screenshots/Orders_Page_1.png)

### 2. Order Details

![Order Details Page](screenshots/Orders_Page_2.png)

## Admin Dashboard & Management Screenshots

The Admin Panel allows administrators to monitor store activity and manage products, categories and customer orders.

### 1. Admin Dashboard

![Admin Dashboard](screenshots/Admin_Dashboard_1.png)

### 2. Manage Orders

![Manage Orders](screenshots/Manage_Orders_1.png)

![Manage Orders – Additional View](screenshots/Manage_Orders_2.png)

### 3. Manage Products

![Add New Product](screenshots/Manage_Products_1.png)

![Product Inventory](screenshots/Manage_Products_2.png)

### 4. Manage Categories

![Add New Category](screenshots/Manage_Categories_1.png)

![All Categories](screenshots/Manage_Categories_2.png)

## Project Architecture

MyShop follows a client-server architecture. The React frontend communicates with the Node.js and Express backend through REST APIs. The backend interacts with the MySQL-compatible TiDB Cloud database to store and retrieve application data.

Razorpay is integrated for online payments, while webhooks are used to process payment and refund events.

### Architecture Diagram

```mermaid
flowchart TD
    U["User / Admin"]
    F["React 19 + Vite Frontend"]

    subgraph B["Node.js + Express Backend"]
        API["REST API Routes"]
        WH["Webhook Endpoint"]
    end

    DB[("MySQL / TiDB Cloud")]
    R["Razorpay Payment Gateway"]

    U --> F
    F <-->|"Fetch API / HTTP Requests"| API
    API <--> DB
    API <-->|"Payment API"| R
    R -->|"Payment / Refund Events"| WH
    WH --> DB
```
## Database Design

MyShop uses a MySQL-compatible relational database to store user information, product details, shopping cart items, orders, and payment information.

The database consists of the following main tables:

### 1. Users
Stores registered user and admin account information.

- `user_id` – Primary key
- `name` – User's name
- `email` – User's email address
- `password` – Hashed password
- `role` – User role (user/admin)

### 2. Categories
Stores product category information.

- `category_id` – Primary key
- `category_name` – Category name

### 3. Products
Stores product details and inventory information.

- `product_id` – Primary key
- `name` – Product name
- `price` – Product price
- `stock` – Available stock
- `category_id` – Associated category
- `image_url` – Product image URL

### 4. Cart
Stores products added to users' shopping carts.

- `cart_id` – Primary key
- `user_id` – Associated user
- `product_id` – Associated product
- `quantity` – Selected product quantity

### 5. Orders
Stores customer order details, payment information, and refund status.

- `order_id` – Primary key
- `user_id` – Associated user
- `orderDate` – Order creation date
- `status` – Order status
- `payment_method` – Selected payment method
- `payment_status` – Payment status
- `total_amount` – Total order amount
- `razorpay_order_id` – Razorpay order ID
- `razorpay_payment_id` – Razorpay payment ID
- `refund_status` – Refund status
- `razorpay_refund_id` – Razorpay refund ID
- `refund_idempotency_key` – Unique key used for refund request idempotency

### 6. Order Items
Stores individual products included in each order.

- `item_id` – Primary key
- `order_id` – Associated order
- `product_id` – Associated product
- `quantity` – Ordered quantity
- `price` – Product price at the time of ordering

### Table Relationships

- One user can have multiple cart items.
- One user can place multiple orders.
- One category can contain multiple products.
- One order can contain multiple order items.
- A product can appear in multiple cart items and order items.

## Technologies Used

### Frontend
- React.js
- JavaScript
- HTML5
- CSS3
- Vite
- React Router

### Backend
- Node.js
- Express.js

### Database
- MySQL
- TiDB Cloud (MySQL-compatible cloud database)

### Payment Integration
- Razorpay (Test Mode)

### Deployment & Hosting
- Vercel – Frontend Hosting
- Render – Backend Hosting
- TiDB Cloud – Database Hosting

### Development Tools
- Visual Studio Code
- Postman
- Git
- GitHub
## Project Structure

```text
MyShop/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── utils/
│   └── ...
│
├── ecommerse_frontend/
│   ├── public/
│   ├── src/
│   └── ...
│
├── .gitignore
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/Rashmi-123666/MyShop.git
cd MyShop
```

### 2. Set Up the Backend

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder and configure the environment variables required by the application.

Example:

```env
DB_MODE=tidb
TIDB_HOST=your_tidb_host
TIDB_PORT=4000
TIDB_USER=your_tidb_user
TIDB_PASSWORD=your_tidb_password
TIDB_NAME=myshop

JWT_SECRET=your_jwt_secret
PORT=5000

RAZORPAY_KEY_ID=your_razorpay_test_key_id
RAZORPAY_KEY_SECRET=your_razorpay_test_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_test_webhook_secret
```

Use your actual database configuration and keep all secret values private.

Start the backend:

```bash
npm start
```

### 3. Set Up the Frontend

Open a new terminal and navigate to the frontend folder:

```bash
cd ecommerse_frontend
npm install
```
Create a `.env` file inside the `ecommerse_frontend` folder.

Example:

```env
VITE_API_URL=http://localhost:5000
VITE_RAZORPAY_KEY_ID=your_razorpay_test_key_id
```

Start the frontend development server:

```bash
npm run dev
```


### 4. Database Setup

MyShop uses TiDB Cloud, a MySQL-compatible relational database.

- Create a TiDB Cloud database.
- Configure the database connection using the backend environment variables provided above.
- Ensure that all required tables are created according to the project database schema.

The deployed application uses TiDB Cloud for database hosting.

### 5. Payment Testing

MyShop integrates Razorpay in Test Mode for demonstrating online payment functionality.

- Test credentials are used to simulate online payments.
- No real money is deducted during testing.
- Payment verification and webhook handling are implemented.
- Refund processing can also be tested using the Razorpay Test Mode integration.

This allows users to explore the payment workflow without making actual financial transactions.

## Future Improvements
- Improve application performance and scalability.
- Improve the user interface and responsiveness.
- Add product reviews and ratings.
- Introduce additional features for customers and administrators.


## Author

Developed as a full-stack e-commerce project using React.js, Node.js, Express.js, and a MySQL-compatible database.
**GitHub Repository:** https://github.com/Rashmi-123666/MyShop
