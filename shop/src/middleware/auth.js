import { randomBytes } from 'node:crypto';
import { config } from '../config.js';
import { db } from '../db.js';
import { ForbiddenError, UnauthorizedError } from '../errors.js';

export function createToken(user) {
  const token = randomBytes(32).toString('base64url');

  db.tokens.set(token, {
    userId: user.id,
    expiresAt: Date.now() + config.tokenTtlSeconds * 1000,
  });

  return {
    token: token,
    tokenType: 'Bearer',
    expiresIn: config.tokenTtlSeconds,
  };
}

// Finds the user by the header "Authorization: Bearer <token>" and saves it in req.user
export function authenticate(req, res, next) {
  const header = req.get('authorization') || '';
  const match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match) {
    throw new UnauthorizedError('Missing or invalid bearer token');
  }

  const token = match[1];
  const savedToken = db.tokens.get(token);
  if (!savedToken) {
    throw new UnauthorizedError('Missing or invalid bearer token');
  }

  if (savedToken.expiresAt <= Date.now()) {
    db.tokens.delete(token);
    throw new UnauthorizedError('Missing or invalid bearer token');
  }

  const user = db.users.find((u) => u.id === savedToken.userId);
  if (!user) {
    throw new UnauthorizedError('Missing or invalid bearer token');
  }

  req.user = user;
  next();
}

// Use these two after authenticate, because they need req.user

export function requireCustomer(req, res, next) {
  if (req.user.role !== 'customer') {
    throw new ForbiddenError('This action requires the customer role');
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    throw new ForbiddenError('This action requires the admin role');
  }
  next();
}
