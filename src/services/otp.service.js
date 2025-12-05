// src/services/otp.service.js

const { queryDatabase } = require('../db/pgConnection');
const bcrypt = require('bcrypt');
const { sendOTPviaMSG91 } = require('./../services/msg91.service');

async function createOtp(mobileNormalized, purpose, rawOtp, expiryMinutes = 5) {
  const codeHash = await bcrypt.hash(rawOtp, 10);

  const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000).toISOString();
  const q = `INSERT INTO otp_logs (mobile_normalized, code_hash, purpose, expires_at) 
             VALUES ($1,$2,$3,$4) RETURNING id`;

  const res = await queryDatabase(q, [
    mobileNormalized,
    codeHash,
    purpose,
    expiresAt
  ]);

  // 💡 SEND OTP VIA MSG91
  try {
    await sendOTPviaMSG91({
      mobile: mobileNormalized,
      otp: rawOtp,
      templateId: process.env.MSG91_OTP_TEMPLATE_ID, // store in .env
      expirySeconds: expiryMinutes * 60
    });
  } catch (err) {
    console.error("MSG91 OTP send failed:", err);
    // optional: you can choose to THROW and stop login
    // throw new Error("SMS failed, try again");
  }

  return res[0];
}

async function verifyOtp(mobileNormalized, purpose, rawOtp) {
    const q = `SELECT * FROM otp_logs 
               WHERE mobile_normalized=$1 
               AND purpose=$2 
               AND is_used=false 
               AND expires_at > NOW() 
               ORDER BY created_at DESC 
               LIMIT 1`;
  
    const res = await queryDatabase(q, [mobileNormalized, purpose]);
    const row = res[0];
    if (!row) {
      console.log("OTP row not found or expired");
      return false;
    }
  
    const ok = await bcrypt.compare(rawOtp, row.code_hash);
  
    if (!ok) {
      console.log("OTP mismatch");
      return false;
    }
  
    await queryDatabase(`UPDATE otp_logs SET is_used=true WHERE id=$1`, [row.id]);
  
    return true;
}
  

module.exports = { createOtp, verifyOtp };
