import { createHmac, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { config } from '../config.js';
import { db, nextId, now } from '../db.js';
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from '../errors.js';
import { authenticate } from '../middleware/auth.js';
import { findCreatedId, saveCreatedId } from '../middleware/idempotency.js';
import { paymentView } from '../serializers.js';
import { getOr404 } from '../utils/query.js';
import { validate } from '../utils/validate.js';
import { changeStatus, getOwnOrder } from './orders.js';

const router = Router();

// Start a payment. The result comes later in the webhook.
router.post('/orders/:id/payments', authenticate, (req, res) => {
  const order = getOwnOrder(req);
  const action = `POST /orders/${order.id}/payments`;

  const createdId = findCreatedId(req, action);
  if (createdId !== null) {
    const oldPayment = db.payments.find((p) => p.id === createdId);
    res.set('Idempotent-Replayed', 'true');
    return res.status(201).json(paymentView(oldPayment));
  }

  if (order.status !== 'pending') {
    throw new ConflictError(`Order ${order.id} is ${order.status}; only pending orders can be paid`);
  }

  const activePayment = db.payments.find((p) => p.orderId === order.id && p.status === 'pending');
  if (activePayment) {
    throw new ConflictError(`A payment for order ${order.id} is already in progress`);
  }

  const time = now();
  const payment = {
    id: nextId('payments'),
    orderId: order.id,
    amount: order.total, // we never take the amount from the client
    currency: order.currency,
    status: 'pending',
    createdAt: time,
    updatedAt: time,
  };
  db.payments.push(payment);
  saveCreatedId(req, action, payment.id);

  res.location(`/api/v1/payments/${payment.id}`);
  res.status(201).json(paymentView(payment));
});

router.get('/payments/:id', authenticate, (req, res) => {
  if (req.user.role !== 'customer') {
    throw new ForbiddenError('Only the order owner can see a payment');
  }

  const payment = getOr404(db.payments, req.params.id, 'Payment');
  const order = db.orders.find((o) => o.id === payment.orderId);
  if (order.userId !== req.user.id) {
    throw new NotFoundError(`Payment ${req.params.id} not found`);
  }
  res.json(paymentView(payment));
});

// ---- Webhook ----

// The payment provider signs the body with our shared secret.
// We calculate the same signature and compare them.
function checkSignature(req) {
  const header = req.get('x-signature') || '';
  const signature = Buffer.from(header.replace(/^sha256=/, ''));

  const hmac = createHmac('sha256', config.webhookSecret);
  hmac.update(req.rawBody || '');
  const expected = Buffer.from(hmac.digest('hex'));

  // timingSafeEqual throws if the lengths are different, so check the length first
  if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) {
    throw new UnauthorizedError('Invalid webhook signature');
  }
}

router.post('/webhooks/payments', (req, res) => {
  checkSignature(req);

  const input = validate(req.body, {
    eventId: { type: 'string', required: true, maxLength: 200 },
    paymentId: { type: 'int', required: true, min: 1 },
    status: { type: 'enum', required: true, values: ['succeeded', 'failed'] },
  });

  // we already processed this event
  if (db.webhookEvents.has(input.eventId)) {
    return res.status(204).end();
  }

  const payment = db.payments.find((p) => p.id === input.paymentId);
  if (!payment) {
    throw new NotFoundError(`Payment ${input.paymentId} not found`);
  }
  db.webhookEvents.add(input.eventId);

  // the payment already has a result
  if (payment.status !== 'pending') {
    return res.status(204).end();
  }

  const order = db.orders.find((o) => o.id === payment.orderId);

  if (input.status === 'failed') {
    // the order is still pending, so the customer can try again
    payment.status = 'failed';
  } else if (order.status === 'pending') {
    payment.status = 'succeeded';
    changeStatus(order, ['pending'], 'paid');
  } else {
    // the order was cancelled before the payment finished, so return the money
    payment.status = 'refunded';
  }
  payment.updatedAt = now();

  res.status(204).end();
});

export default router;
