const express = require("express");
const app = express();

app.use(express.json());

// existing routes…
const otpRoutes = require("./routes/auth.routes");
app.use("/auth", otpRoutes);

// ⭐ ADD THIS NEW ROUTE
const vendorServiceRoutes = require("./routes/vendorService.emi.routes");
app.use("/vendor-service", vendorServiceRoutes);

// export app
module.exports = app;
