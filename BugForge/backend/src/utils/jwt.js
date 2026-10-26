import jwt from 'jsonwebtoken';

/**
 * Generate a signed JWT token for an authenticated user
 */
export const generateToken = (payload) => {
  const secret = process.env.JWT_SECRET || 'bugforge_fallback_dev_secret_change_in_prod';
  const expiresIn = process.env.JWT_EXPIRES_IN || '1d';

  return jwt.sign(payload, secret, { expiresIn });
};

/**
 * Verify JWT token string and return decoded payload
 */
export const verifyToken = (token) => {
  const secret = process.env.JWT_SECRET || 'bugforge_fallback_dev_secret_change_in_prod';
  return jwt.verify(token, secret);
};
