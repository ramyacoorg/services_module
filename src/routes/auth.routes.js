// src/routes/auth.routes.js

const express = require("express");
const router = express.Router();

const {
  sendOtp,
  verifyOtpController,
} = require("../controllers/auth.controller");

// POST /auth/send-otp
router.post("/send-otp", sendOtp);

// POST /auth/verify-otp
router.post("/verify-otp", verifyOtpController);

module.exports = router;
