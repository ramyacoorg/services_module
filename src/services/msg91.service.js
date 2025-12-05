// src/services/msg91.service.js

const https = require("https");

// This function sends OTP via MSG91 using the official OTP API (NOT flow API)
function sendOTPviaMSG91({ mobile, otp, templateId, expirySeconds = 300 }) {
  return new Promise((resolve, reject) => {
    try {
      const rawMobile = String(mobile).replace(/\D/g, "");
      const mobileWithCode = rawMobile.startsWith("91")
        ? rawMobile
        : `91${rawMobile}`;

      const payload = JSON.stringify({
        OTP: otp // MSG91 expects key "OTP"
      });

      const path = `/api/v5/otp?mobile=${mobileWithCode}`
        + `&authkey=${process.env.MSG91_AUTH_KEY}`
        + `&otp_expiry=${expirySeconds}`
        + `&template_id=${templateId}`
        + `&realTimeResponse=1`;

      const options = {
        method: "POST",
        hostname: "control.msg91.com",
        path,
        headers: {
          accept: "application/json",
          "content-type": "application/json"
        }
      };

      const req = https.request(options, (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));

        res.on("end", () => {
          const body = Buffer.concat(chunks).toString();

          try {
            const parsed = JSON.parse(body);
            resolve(parsed);
          } catch (err) {
            console.error("MSG91 non-JSON response:", body);
            resolve({ success: false, raw: body });
          }
        });
      });

      req.on("error", (err) => {
        console.error("MSG91 OTP API Error:", err);
        reject(err);
      });

      req.write(payload);
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { sendOTPviaMSG91 };
