// src/routes/auth.routes.js

const express = require("express");
const router = express.Router();

const {
  sendOtp,
  verifyOtpController,
  refreshAccessToken,
} = require("../controllers/auth.controller");

// POST /auth/send-otp
router.post("/send-otp", sendOtp);

// POST /auth/verify-otp
router.post("/verify-otp", verifyOtpController);

//post verify  refresh token
router.post("/refresh-access-token",refreshAccessToken)

module.exports = router;
