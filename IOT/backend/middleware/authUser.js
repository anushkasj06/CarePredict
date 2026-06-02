const jwt = require('jsonwebtoken');

/**
 * JWT Authentication Middleware for the IOT backend.
 * Reuses the same JWT_SECRET as the main Backend so that
 * tokens issued at login are valid here too.
 *
 * Expects the token in the `utoken` header (same convention as the main backend).
 */
const authUser = (req, res, next) => {
  try {
    const token = req.headers.utoken;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not Authorized. Please login first.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.id;          // attach userId to every request
    req.body.userId = decoded.id;     // also on body for convenience
    next();
  } catch (error) {
    console.error('[Auth] Token verification failed:', error.message);
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token. Please login again.'
    });
  }
};

module.exports = authUser;
