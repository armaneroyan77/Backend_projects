import { Router } from 'express';
import { db, nextId, now } from '../db.js';
import { ConflictError, UnauthorizedError } from '../errors.js';
import { createToken } from '../middleware/auth.js';
import { userView } from '../serializers.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { validate } from '../utils/validate.js';

const router = Router();

// If the email does not exist, we check the password against this hash.
// This way login takes the same time, and nobody can guess which emails are registered.
const FAKE_HASH = hashPassword('fake-password');

// Sign up
router.post('/users', (req, res) => {
  const input = validate(req.body, {
    name: { type: 'string', required: true, maxLength: 100 },
    email: { type: 'email', required: true },
    password: { type: 'string', required: true, minLength: 8, maxLength: 128, noTrim: true },
  });

  const sameEmail = db.users.find((u) => u.email === input.email);
  if (sameEmail) {
    throw new ConflictError('Email is already registered');
  }

  const time = now();
  const user = {
    id: nextId('users'),
    email: input.email,
    name: input.name,
    role: 'customer',
    passwordHash: hashPassword(input.password),
    createdAt: time,
    updatedAt: time,
  };
  db.users.push(user);

  res.location('/api/v1/me');
  res.status(201).json(userView(user));
});

// Log in
router.post('/tokens', (req, res) => {
  const input = validate(req.body, {
    email: { type: 'email', required: true },
    password: { type: 'string', required: true, noTrim: true },
  });

  const user = db.users.find((u) => u.email === input.email);
  const passwordHash = user ? user.passwordHash : FAKE_HASH;
  const passwordIsCorrect = verifyPassword(input.password, passwordHash);

  if (!user || !passwordIsCorrect) {
    throw new UnauthorizedError('Invalid email or password');
  }

  res.json(createToken(user));
});

export default router;
