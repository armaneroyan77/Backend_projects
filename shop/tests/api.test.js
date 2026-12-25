import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { after, before, beforeEach, describe, test } from 'node:test';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { resetDb } from '../src/db.js';

let server;
let base;

before(async () => {
  server = createApp({ rateLimitPerMinute: 100_000 }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(() => server.close());
beforeEach(() => resetDb());

async function call(method, path, { token, body, headers = {}, raw } = {}) {
  const payload = raw ?? (body === undefined ? undefined : JSON.stringify(body));
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(payload !== undefined && { 'content-type': 'application/json' }),
      ...(token && { authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: payload,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
}

const sign = (raw) => createHmac('sha256', config.webhookSecret).update(raw).digest('hex');

async function webhook(payload, signature) {
  const raw = JSON.stringify(payload);
  return call('POST', '/webhooks/payments', { raw, headers: { 'x-signature': signature ?? sign(raw) } });
}

async function signUp(email = 'ani@example.com') {
  const user = await call('POST', '/users', { body: { name: 'Ani', email, password: 'secret123' } });
  assert.equal(user.status, 201);
  const login = await call('POST', '/tokens', { body: { email, password: 'secret123' } });
  assert.equal(login.status, 200);
  return login.body.token;
}

async function adminToken() {
  const res = await call('POST', '/tokens', {
    body: { email: config.adminEmail, password: config.adminPassword },
  });
  return res.body.token;
}

async function addAddress(token) {
  const res = await call('POST', '/me/addresses', {
    token,
    body: { line1: 'Abovyan 1', city: 'Yerevan', country: 'AM', postalCode: '0001' },
  });
  assert.equal(res.status, 201);
  return res.body.id;
}

/** Customer with a pending order of product 4 ×1 and product 9 ×2. */
async function customerWithOrder() {
  const token = await signUp();
  await call('POST', '/me/cart/items', { token, body: { productId: 4, quantity: 1 } });
  await call('POST', '/me/cart/items', { token, body: { productId: 9, quantity: 2 } });
  const addressId = await addAddress(token);
  const order = await call('POST', '/orders', {
    token, body: { addressId }, headers: { 'idempotency-key': 'order-1' },
  });
  assert.equal(order.status, 201);
  return { token, addressId, order: order.body };
}

async function pay(token, orderId, key = 'pay-1') {
  const payment = await call('POST', `/orders/${orderId}/payments`, {
    token, headers: { 'idempotency-key': key },
  });
  assert.equal(payment.status, 201);
  return payment.body;
}

describe('Flow 1: from sign-up to delivery', () => {
  test('happy path', async () => {
    const token = await signUp();

    const products = await call('GET', '/products?inStock=true');
    assert.equal(products.status, 200);
    assert.ok(products.body.data.every((p) => p.stock > 0));

    assert.equal((await call('POST', '/me/cart/items', { token, body: { productId: 4, quantity: 1 } })).status, 201);
    assert.equal((await call('POST', '/me/cart/items', { token, body: { productId: 9, quantity: 2 } })).status, 201);
    const cart = await call('GET', '/me/cart', { token });
    assert.equal(cart.body.total, 24000 + 2 * 3500);

    const addressId = await addAddress(token);
    const order = await call('POST', '/orders', {
      token, body: { addressId }, headers: { 'idempotency-key': 'k1' },
    });
    assert.equal(order.status, 201);
    assert.equal(order.body.status, 'pending');
    assert.equal(order.body.total, 31000);
    assert.equal((await call('GET', '/me/cart', { token })).body.items.length, 0);
    assert.equal((await call('GET', '/products/4')).body.stock, 14);

    const payment = await pay(token, order.body.id);
    assert.equal(payment.status, 'pending');
    assert.equal(payment.amount, 31000);

    const hook = await webhook({ eventId: 'evt_1', paymentId: payment.id, status: 'succeeded' });
    assert.equal(hook.status, 204);
    assert.equal((await call('GET', `/orders/${order.body.id}`, { token })).body.status, 'paid');

    const admin = await adminToken();
    const shipped = await call('POST', `/orders/${order.body.id}/ship`, { token: admin });
    assert.equal(shipped.status, 200);
    assert.equal(shipped.body.status, 'shipped');
    const delivered = await call('POST', `/orders/${order.body.id}/deliver`, { token: admin });
    assert.equal(delivered.status, 200);
    assert.equal(delivered.body.status, 'delivered');
  });
});

describe('Flow 2: when something goes wrong', () => {
  test('more than in stock → 409', async () => {
    const token = await signUp();
    const res = await call('POST', '/me/cart/items', { token, body: { productId: 8, quantity: 50 } });
    assert.equal(res.status, 409);
    assert.equal(res.headers.get('content-type'), 'application/problem+json; charset=utf-8');
  });

  test('checkout with an empty cart → 409', async () => {
    const token = await signUp();
    const addressId = await addAddress(token);
    const res = await call('POST', '/orders', {
      token, body: { addressId }, headers: { 'idempotency-key': 'fresh' },
    });
    assert.equal(res.status, 409);
  });

  test('same Idempotency-Key and body → same order; other body → 422', async () => {
    const { token, addressId, order } = await customerWithOrder();
    const again = await call('POST', '/orders', {
      token, body: { addressId }, headers: { 'idempotency-key': 'order-1' },
    });
    assert.equal(again.status, 201);
    assert.equal(again.body.id, order.id);
    assert.equal((await call('GET', '/me/orders', { token })).body.meta.total, 1);

    const other = await call('POST', '/orders', {
      token, body: { addressId: 999 }, headers: { 'idempotency-key': 'order-1' },
    });
    assert.equal(other.status, 422);
  });

  test('missing Idempotency-Key → 400', async () => {
    const token = await signUp();
    const res = await call('POST', '/orders', { token, body: { addressId: 1 } });
    assert.equal(res.status, 400);
  });

  test('cancel a shipped order → 409', async () => {
    const { token, order } = await customerWithOrder();
    const payment = await pay(token, order.id);
    await webhook({ eventId: 'evt_1', paymentId: payment.id, status: 'succeeded' });
    await call('POST', `/orders/${order.id}/ship`, { token: await adminToken() });
    assert.equal((await call('POST', `/orders/${order.id}/cancel`, { token })).status, 409);
  });

  test("another customer's order → 404", async () => {
    const { order } = await customerWithOrder();
    const stranger = await signUp('stranger@example.com');
    assert.equal((await call('GET', `/orders/${order.id}`, { token: stranger })).status, 404);
  });
});

describe('Rules', () => {
  test('validation errors are Problem Details with fields', async () => {
    const token = await signUp();
    const res = await call('POST', '/products/4/reviews', { token, body: { rating: 6, text: 'ok' } });
    assert.equal(res.status, 422);
    assert.deepEqual(res.body, {
      type: 'about:blank',
      title: 'Validation Failed',
      status: 422,
      detail: 'The request has invalid fields',
      instance: '/api/v1/products/4/reviews',
      errors: [{ field: 'rating', message: 'must be an integer between 1 and 5' }],
    });
  });

  test('second review → 409; only author or admin deletes', async () => {
    const token = await signUp();
    const review = await call('POST', '/products/4/reviews', { token, body: { rating: 5, text: 'Great' } });
    assert.equal(review.status, 201);
    assert.equal((await call('POST', '/products/4/reviews', { token, body: { rating: 4, text: 'x' } })).status, 409);

    const other = await signUp('other@example.com');
    assert.equal((await call('DELETE', `/reviews/${review.body.id}`, { token: other })).status, 403);
    assert.equal((await call('DELETE', `/reviews/${review.body.id}`, { token: await adminToken() })).status, 204);
  });

  test('duplicate email → 409, wrong password → 401, no token → 401', async () => {
    await signUp();
    const dup = await call('POST', '/users', { body: { name: 'A', email: 'ANI@example.com', password: 'secret123' } });
    assert.equal(dup.status, 409);
    const bad = await call('POST', '/tokens', { body: { email: 'ani@example.com', password: 'wrongpass' } });
    assert.equal(bad.status, 401);
    assert.equal((await call('GET', '/me')).status, 401);
  });

  test('admin cannot use a cart → 403; customer cannot create products → 403', async () => {
    assert.equal((await call('GET', '/me/cart', { token: await adminToken() })).status, 403);
    const token = await signUp();
    const res = await call('POST', '/products', {
      token, body: { name: 'X', price: 1, stock: 1, categoryId: 1 },
    });
    assert.equal(res.status, 403);
  });

  test('product filters, sort and pagination', async () => {
    const res = await call('GET', '/products?categoryId=1&minPrice=1000&inStock=true&sort=-price&page=1&limit=2');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.map((p) => p.price), [32000, 24000]);
    assert.deepEqual(res.body.meta, { page: 1, limit: 2, total: 4, totalPages: 2 });

    assert.equal((await call('GET', '/products?limit=abc')).status, 400);
    assert.equal((await call('GET', '/products?limit=101')).status, 400);
    assert.equal((await call('GET', '/products?minPrice=10&maxPrice=5')).status, 400);
  });

  test('price change does not change old orders', async () => {
    const { order } = await customerWithOrder();
    const admin = await adminToken();
    await call('PATCH', '/products/4', { token: admin, body: { price: 99999 } });
    const res = await call('GET', `/orders/${order.id}`, { token: admin });
    assert.equal(res.body.items[0].price, 24000);
  });

  test('cancelling a paid order refunds it and restores stock', async () => {
    const { token, order } = await customerWithOrder();
    const payment = await pay(token, order.id);
    await webhook({ eventId: 'evt_1', paymentId: payment.id, status: 'succeeded' });

    const cancel = await call('POST', `/orders/${order.id}/cancel`, { token });
    assert.equal(cancel.status, 200);
    assert.equal(cancel.body.status, 'cancelled');
    assert.equal((await call('GET', `/payments/${payment.id}`, { token })).body.status, 'refunded');
    assert.equal((await call('GET', '/products/4')).body.stock, 15);
  });

  test('failed payment keeps the order pending and allows a retry', async () => {
    const { token, order } = await customerWithOrder();
    const first = await pay(token, order.id, 'p1');
    await webhook({ eventId: 'evt_f', paymentId: first.id, status: 'failed' });
    assert.equal((await call('GET', `/orders/${order.id}`, { token })).body.status, 'pending');

    const second = await pay(token, order.id, 'p2');
    assert.notEqual(second.id, first.id);
  });

  test('webhook: bad signature → 401, repeated eventId → 204 without changes', async () => {
    const { token, order } = await customerWithOrder();
    const payment = await pay(token, order.id);

    const bad = await webhook({ eventId: 'e1', paymentId: payment.id, status: 'succeeded' }, 'deadbeef');
    assert.equal(bad.status, 401);

    assert.equal((await webhook({ eventId: 'e1', paymentId: payment.id, status: 'failed' })).status, 204);
    assert.equal((await webhook({ eventId: 'e1', paymentId: payment.id, status: 'succeeded' })).status, 204);
    assert.equal((await call('GET', `/payments/${payment.id}`, { token })).body.status, 'failed');
  });

  test('category with products cannot be deleted', async () => {
    const admin = await adminToken();
    assert.equal((await call('DELETE', '/categories/1', { token: admin })).status, 409);
    const created = await call('POST', '/categories', { token: admin, body: { name: 'Toys' } });
    assert.equal(created.status, 201);
    assert.equal((await call('POST', '/categories', { token: admin, body: { name: 'toys' } })).status, 409);
    assert.equal((await call('DELETE', `/categories/${created.body.id}`, { token: admin })).status, 204);
  });

  test('malformed JSON → 400, unknown route → 404', async () => {
    assert.equal((await call('POST', '/users', { raw: '{bad' })).status, 400);
    assert.equal((await call('GET', '/nope')).status, 404);
  });
});

test('rate limit → 429 with Retry-After', async () => {
  const limited = createApp({ rateLimitPerMinute: 2 }).listen(0);
  await new Promise((resolve) => limited.once('listening', resolve));
  const url = `http://127.0.0.1:${limited.address().port}/api/v1/categories`;
  try {
    await fetch(url);
    await fetch(url);
    const res = await fetch(url);
    assert.equal(res.status, 429);
    assert.ok(Number(res.headers.get('retry-after')) > 0);
  } finally {
    limited.close();
  }
});
