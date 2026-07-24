const { Pool } = require("pg");
require("dotenv").config();

// Match these to the server you register in pgAdmin.
// (Right-click "Servers" in pgAdmin > Register > Server, then create a
// database called "ecommerce" inside it, or change DB_NAME below.)
const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "postgres",
  database: process.env.DB_NAME || "ecommerce",
});

pool
  .connect()
  .then((client) => {
    console.log("PostgreSQL Connected");
    client.release();
  })
  .catch((err) => console.error("PostgreSQL connection error:", err.message));

module.exports = pool;
