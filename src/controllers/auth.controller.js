const { createOtp, verifyOtp } = require('../services/otp.service');
const { queryDatabase } = require('../db/pgConnection');
const jwt = require('../utils/jwt'); // generateAccessToken, generateRefreshToken, sign/verify

// POST /auth/send-otp { mobile }
async function sendOtp(req, res) {
  const { mobile } = req.body;
  const mobileNormalized = mobile.replace(/\D/g,'');
  // create user if not exist
  let userRes = await queryDatabase(`SELECT * FROM users WHERE mobile_normalized=$1`, [mobileNormalized]);
  let user = userRes[0];
  if (!user) {
    const insert = await queryDatabase(
        `INSERT INTO users (role, mobile_number) VALUES ($1,$2) RETURNING *`,
        ['member', mobile]
      );
    user = insert[0];
  }
  // create OTP
  const rawOtp = Math.floor(100000 + Math.random()*900000).toString(); // 6-digit
  await createOtp(mobileNormalized, 'member_login', rawOtp);
  // TODO: send OTP via SMS provider
  console.log('OTP (for dev):', rawOtp);
  return res.json({ ok: true, message: 'OTP sent' });
}

// POST /auth/verify-otp { mobile, otp }
async function verifyOtpController(req, res) {
  const { mobile, otp } = req.body;
  const mobileNormalized = mobile.replace(/\D/g,'');
  const ok = await verifyOtp(mobileNormalized, 'member_login', otp);
  if (!ok) return res.status(400).json({ error: 'Invalid or expired OTP' });

  const userRes = await queryDatabase(`SELECT * FROM users WHERE mobile_normalized=$1`, [mobileNormalized]);
  const user = userRes[0];
  // mark mobile verified
  await queryDatabase(`UPDATE users SET is_mobile_verified=true WHERE id=$1`, [user.id]);

  // Create tokens
  const accessToken = jwt.generateAccessToken({ userId: user.id, role: user.role });
  const refreshToken = jwt.generateRefreshToken();
  const refreshHash = jwt.hashToken(refreshToken); // hashed before storing
  await queryDatabase(`INSERT INTO auth_sessions (user_id, refresh_token_hash, expires_at) VALUES ($1,$2,$3)`, [user.id, refreshHash, new Date(Date.now()+30*24*3600*1000).toISOString()]);

  return res.json({ accessToken, refreshToken, user });
}

module.exports = { sendOtp, verifyOtpController };
