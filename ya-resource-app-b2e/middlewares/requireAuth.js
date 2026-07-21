import createError from 'http-errors';
import { COOKIE_NAME, verifyToken } from '../lib/jwt.js';

function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies[COOKIE_NAME];

  if (!token) {
    return next(createError(401, 'Not authenticated'));
  }

  try {
    req.user = verifyToken(token);
    next();
  } catch (err) {
    next(createError(401, 'Invalid or expired token'));
  }
}

export default requireAuth;
