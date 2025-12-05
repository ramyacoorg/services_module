const express = require("express");
const app = express();
const cookieParser = require('cookie-parser');


app.use(express.json());
app.use(cookieParser());

// Import routes
const authRoutes = require("./routes/auth.routes");

// Route mapping
app.use("/auth", authRoutes);

// Export app
module.exports = app;
