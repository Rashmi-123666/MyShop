# MyShop – Full-Stack E-Commerce Website

MyShop is a full-stack e-commerce web application built using React, Node.js, Express.js, and MySQL. It allows customers to browse products, search and filter items, manage their shopping carts, and place orders. It also includes an admin dashboard for managing products, categories, and customer orders.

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
- Automatic refund handling when sufficient product stock is unavailable after payment capture.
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

## Technologies Used

**Frontend**
- React.js
- JavaScript
- HTML5
- CSS3
- Vite
- React Router

**Backend**
- Node.js
- Express.js

**Database**
- MySQL

**Payment Gateway**
- Razorpay (Test Mode)

**Development Tools**
- Visual Studio Code
- Git and GitHub
- Postman

## Project Structure

```text
ecommerce-project/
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
DB_HOST=your_database_host
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=your_database_name
JWT_SECRET=your_jwt_secret
PORT=5000

RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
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

Start the frontend development server:

```bash
npm run dev
```

### 4. Database Setup

- Create the MySQL database.
- Configure the database connection using the backend environment variables.
- Create the required tables using your project database schema.

### 5. Payment Testing

Razorpay is integrated in Test Mode. Use Razorpay's test credentials and test payment methods to verify online payment functionality.

## Future Improvements
- Deploy the application online.
- Improve the user interface and responsiveness.
- Add product reviews and ratings.
- Introduce additional features for customers and administrators.

## Author

Developed as a full-stack e-commerce project using React.js, Node.js, Express.js, and MySQL.
**GitHub Repository:** https://github.com/Rashmi-123666/MyShop