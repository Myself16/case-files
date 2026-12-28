const path = require("path");
require("dotenv").config({
  path: path.join(__dirname, ".env"),
});
const { Pool } = require("pg");

const db = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "case_files",
});

module.exports = db;
