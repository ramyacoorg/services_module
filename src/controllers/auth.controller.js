const { createOtp, verifyOtp } = require('../services/otp.service');
const { queryDatabase } = require('../db/pgConnection');
const jwt = require('../utils/jwt'); // generateAccessToken, generateRefreshToken, sign/verify

// POST /auth/send-otp { mobile }
async function sendOtp(req, res) {
    const { mobile, role, purpose } = req.body;
    const mobileNormalized = mobile.replace(/\D/g, '');
  
    // Check if user already exists
    let userRes = await queryDatabase(
      `SELECT * FROM users WHERE mobile_normalized = $1`,
      [mobileNormalized]
    );
    let user = userRes[0];
  
    if (!user) {
      // User does not exist → Create fresh user
      const insert = await queryDatabase(
        `INSERT INTO users (role, mobile_number, mobile_normalized)
         VALUES ($1,$2,$3)
         RETURNING *`,
        [role, mobile, mobileNormalized]
      );
      user = insert[0];
    } else {
      // User exists → check role conflict
      if (user.role !== role) {
        return res.status(400).json({
          error: `This mobile number is already registered as '${user.role}'.`
        });
      }
    }
  
    // Generate OTP
    const rawOtp = Math.floor(100000 + Math.random() * 900000).toString();
    await createOtp(mobileNormalized, purpose, rawOtp);
  
    console.log('OTP (dev):', rawOtp);
  
    return res.json({
      ok: true,
      message: 'OTP sent successfully',
      role: user.role,
      user_id: user.id
    });
  }

// POST /auth/verify-otp
// body: { mobile, otp, purpose, client } client optional: 'mobile'|'web'
async function verifyOtpController(req, res) {
    try {
      const { mobile, otp, purpose, client } = req.body;
      const mobileNormalized = String(mobile).replace(/\D/g, '');
  
      const ok = await verifyOtp(mobileNormalized, purpose, otp);
      if (!ok) return res.status(400).json({ error: 'Invalid or expired OTP' });
  
      const userRes = await queryDatabase(`SELECT * FROM users WHERE mobile_normalized=$1`, [mobileNormalized]);
      const user = userRes.rows ? userRes.rows[0] : userRes[0];
  
      await queryDatabase(`UPDATE users SET is_mobile_verified=true WHERE id=$1`, [user.id]);
  
      const accessToken = jwt.generateAccessToken({ userId: user.id, role: user.role });
      const refreshToken = jwt.generateRefreshToken();
      const refreshHash = jwt.hashToken(refreshToken);
  
      await queryDatabase(
        `INSERT INTO auth_sessions (user_id, refresh_token_hash, expires_at)
         VALUES ($1,$2,$3)`,
        [user.id, refreshHash, new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString()]
      );
  
      // If client === 'web' set cookie. If mobile, DO NOT set secure cookie; instead return refresh token in JSON.
      if (client === 'web') {
        res.cookie('refreshToken', refreshToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'strict',
          maxAge: 30 * 24 * 3600 * 1000,
          path: '/'
        });
  
        return res.json({ accessToken, user });
      } else {
        // mobile client — return refresh token in JSON so RN app can store it in secure storage
        return res.json({ accessToken, refreshToken, user });
      }
    } catch (err) {
      console.error('verifyOtpController error', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

// POST /auth/refresh
// supports cookie OR Authorization header OR body
// async function refreshAccessToken(req, res) {
//     try {
//       // 1) Check cookie
//       let refreshToken = req.cookies && req.cookies.refreshToken;
  
//       // 2) If not found in cookie, check Authorization header: "Bearer <token>"
//       if (!refreshToken) {
//         const authHeader = req.headers.authorization || req.headers.Authorization || '';
//         if (authHeader && authHeader.startsWith('Bearer ')) {
//           refreshToken = authHeader.split(' ')[1];
//         }
//       }
  
//       // 3) If not found, check body
//       if (!refreshToken && req.body && req.body.refreshToken) {
//         refreshToken = req.body.refreshToken;
//       }
  
//       if (!refreshToken) {
//         return res.status(401).json({ error: 'No refresh token provided' });
//       }
  
//       const refreshHash = jwt.hashToken(refreshToken);
  
//       const sessionRes = await queryDatabase(
//         `SELECT * FROM auth_sessions WHERE refresh_token_hash=$1 AND expires_at > NOW()`,
//         [refreshHash]
//       );
//       const session = sessionRes.rows ? sessionRes.rows[0] : sessionRes[0];
  
//       if (!session) {
//         return res.status(401).json({ error: 'Invalid refresh token' });
//       }
  
//       // Optionally: rotate refresh token — issue new refresh token, delete old session
//       // (recommended) — implement rotation to prevent replay.
//       const newAccessToken = jwt.generateAccessToken({ userId: session.user_id });
  
//       return res.json({ accessToken: newAccessToken });
//     } catch (err) {
//       console.error('refreshAccessToken error', err);
//       return res.status(500).json({ error: 'Internal server error' });
//     }
// }

async function refreshAccessToken(req, res) {
    try {
      let refreshToken = 
        req.cookies?.refreshToken ||
        (req.headers.authorization?.startsWith("Bearer ") 
          ? req.headers.authorization.split(" ")[1]
          : null) ||
        req.body?.refreshToken;
  
      if (!refreshToken) {
        return res.status(401).json({ error: 'No refresh token provided' });
      }
  
      const refreshHash = jwt.hashToken(refreshToken);
  
      const sessionRes = await queryDatabase(
        `SELECT * FROM auth_sessions 
         WHERE refresh_token_hash=$1 AND expires_at > NOW()`,
        [refreshHash]
      );
  
      const session = sessionRes[0] || sessionRes.rows?.[0];
      if (!session) {
        return res.status(401).json({ error: 'Invalid refresh token' });
      }
  
      // ---------------------------
      // 🔐 REFRESH TOKEN ROTATION
      // ---------------------------
  
      const newRefreshToken = jwt.generateRefreshToken();
      const newRefreshHash = jwt.hashToken(newRefreshToken);
      const newExpiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
  
      // Delete old refresh session
      await queryDatabase(`DELETE FROM auth_sessions WHERE id=$1`, [session.id]);
  
      // Insert new session
      await queryDatabase(
        `INSERT INTO auth_sessions (user_id, refresh_token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [session.user_id, newRefreshHash, newExpiresAt]
      );
  
      // New access token
      const newAccessToken = jwt.generateAccessToken({ userId: session.user_id });
  
      // If cookie-client → set new cookie
      if (req.cookies?.refreshToken) {
        res.cookie("refreshToken", newRefreshToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "strict",
          maxAge: 30 * 24 * 3600 * 1000,
          path: "/",
        });
  
        return res.json({ accessToken: newAccessToken });
      }
  
      // For mobile → return new refresh token in JSON
      return res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  
    } catch (err) {
      console.error("refreshAccessToken error", err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
  
  
  

module.exports = { sendOtp, verifyOtpController, refreshAccessToken };
