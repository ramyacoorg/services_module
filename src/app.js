const express = require("express");
const app = express();

app.use(express.json());

// Import routes
const authRoutes = require("./routes/auth.routes");

// Route mapping
app.use("/auth", authRoutes);

// Export app
module.exports = app;
