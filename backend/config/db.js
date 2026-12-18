
const mysql = require("mysql2/promise");

// Select database configuration
const isTiDB = process.env.DB_MODE === "tidb";

const dbConfig = {
    host: isTiDB ? process.env.TIDB_HOST : process.env.DB_HOST,

    port: Number(
        isTiDB
            ? process.env.TIDB_PORT || 4000
            : process.env.DB_PORT || 3306
    ),

    user: isTiDB ? process.env.TIDB_USER : process.env.DB_USER,

    password: isTiDB
        ? process.env.TIDB_PASSWORD
        : process.env.DB_PASSWORD,

    database: isTiDB ? process.env.TIDB_NAME : process.env.DB_NAME,

    ssl: isTiDB
        ? {
            minVersion: "TLSv1.2",
            rejectUnauthorized: true
        }
        : undefined
};

// Create database connection pool
const pool = mysql.createPool(dbConfig);
// Test actual database connectivity
pool.getConnection()
    .then(connection => {
        console.log("Database connection successful!");
        connection.release();
    })
    .catch(error => {
        console.error("Database connection failed:", error.message);
    });
console.log(
    `Database pool configured for ${isTiDB ? "TiDB Cloud" : "Local MySQL"}`
);

module.exports = pool;
