// db/pgConnection.js
const { Pool } = require('pg');
require('dotenv').config();
// Create a new pool instance for PostgreSQL connection
const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: {
    rejectUnauthorized: false, // You may need to adjust SSL settings based on your environment
  },
});

// Function to query the database
const queryDatabase = async (text, params) => {
  try {
    const result = await pool.query(text, params);
    return result.rows;
  } catch (error) {
    console.error('Database query error:', error);
    throw error; // Rethrow error to be handled at the route level
  }
};

// Function to check DB connection
const checkConnection = async () => {
    try {
      await pool.connect();  // This actually attempts to connect to the DB
      console.log('PG DB connected successfully');
    } catch (err) {
      console.error('Failed to connect to PG DB:', err);
      process.exit(1); // Exit process with failure code
    }
  };
  

// Export functions
module.exports = { queryDatabase, checkConnection,pool};
