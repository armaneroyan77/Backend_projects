import { Router } from 'express';
import { db, nextId, now } from '../db.js';
import { ConflictError } from '../errors.js';
import { authenticate, requireCustomer } from '../middleware/auth.js';
import { addressView, userView } from '../serializers.js';
import { getOr404, paginate, parsePaging } from '../utils/query.js';
import { validate } from '../utils/validate.js';

const router = Router();

router.get('/me', authenticate, (req, res) => {
  res.json(userView(req.user));
});

router.patch('/me', authenticate, (req, res) => {
  const input = validate(req.body, {
    name: { type: 'string', maxLength: 100 },
    email: { type: 'email' },
  });

  if (input.email) {
    const sameEmail = db.users.find((u) => u.email === input.email && u.id !== req.user.id);
    if (sameEmail) {
      throw new ConflictError('Email is already registered');
    }
  }

  Object.assign(req.user, input);
  req.user.updatedAt = now();
  res.json(userView(req.user));
});

// ---- Addresses ----

// Only the addresses of this user, so another user's address gives 404.
function getMyAddresses(req) {
  return db.addresses.filter((address) => address.userId === req.user.id);
}

router.get('/me/addresses', authenticate, requireCustomer, (req, res) => {
  const paging = parsePaging(req.query);
  const addresses = getMyAddresses(req).map(addressView);
  res.json(paginate(addresses, paging));
});

router.post('/me/addresses', authenticate, requireCustomer, (req, res) => {
  const input = validate(req.body, {
    line1: { type: 'string', required: true, maxLength: 200 },
    city: { type: 'string', required: true, maxLength: 100 },
    country: { type: 'string', required: true, maxLength: 100 },
    postalCode: { type: 'string', required: true, maxLength: 20 },
  });

  const time = now();
  const address = {
    id: nextId('addresses'),
    userId: req.user.id,
    line1: input.line1,
    city: input.city,
    country: input.country,
    postalCode: input.postalCode,
    createdAt: time,
    updatedAt: time,
  };
  db.addresses.push(address);

  res.location(`/api/v1/me/addresses/${address.id}`);
  res.status(201).json(addressView(address));
});

router.get('/me/addresses/:id', authenticate, requireCustomer, (req, res) => {
  const address = getOr404(getMyAddresses(req), req.params.id, 'Address');
  res.json(addressView(address));
});

router.patch('/me/addresses/:id', authenticate, requireCustomer, (req, res) => {
  const address = getOr404(getMyAddresses(req), req.params.id, 'Address');
  const input = validate(req.body, {
    line1: { type: 'string', maxLength: 200 },
    city: { type: 'string', maxLength: 100 },
    country: { type: 'string', maxLength: 100 },
    postalCode: { type: 'string', maxLength: 20 },
  });

  Object.assign(address, input);
  address.updatedAt = now();
  res.json(addressView(address));
});

router.delete('/me/addresses/:id', authenticate, requireCustomer, (req, res) => {
  const address = getOr404(getMyAddresses(req), req.params.id, 'Address');
  db.addresses = db.addresses.filter((a) => a.id !== address.id);
  res.status(204).end();
});

export default router;
