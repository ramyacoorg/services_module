// utils/jwt.js
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// Load secrets from environment variables
const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET;
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET;

// Access token expiry (15 mins ideal; you can change)
const ACCESS_TOKEN_EXPIRY = "15m";

// Refresh token expiry (30 days)
const REFRESH_TOKEN_EXPIRY = "30d";

/**
 * Generate JWT access token
 * payload = { userId, role }
 */
function generateAccessToken(payload) {
  return jwt.sign(payload, ACCESS_TOKEN_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRY,
  });
}

/**
 * Generate refresh token (random string, NOT JWT)
 */
function generateRefreshToken() {
  return crypto.randomBytes(40).toString("hex"); // 80-char secure token
}

/**
 * Hash refresh token before saving to database
 */
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Verify access token
 */
function verifyAccessToken(token) {
  try {
    return jwt.verify(token, ACCESS_TOKEN_SECRET);
  } catch (err) {
    return null; // invalid or expired
  }
}

/**
 * Verify refresh token (if using JWT refresh; optional)
 * (You are currently storing refresh token as hashed random string,
 * so this function is only if you want JWT-based refresh tokens.)
 */
function verifyRefreshToken(token) {
  try {
    return jwt.verify(token, REFRESH_TOKEN_SECRET);
  } catch (err) {
    return null;
  }
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
  verifyAccessToken,
  verifyRefreshToken,
};
