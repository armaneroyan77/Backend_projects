import { Router } from 'express';
import { config } from '../config.js';
import { db, nextId, now } from '../db.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors.js';
import { authenticate, requireAdmin, requireCustomer } from '../middleware/auth.js';
import { findCreatedId, saveCreatedId } from '../middleware/idempotency.js';
import { orderView } from '../serializers.js';
import { enumParam, getOr404, intParam, paginate, parsePaging } from '../utils/query.js';
import { validate } from '../utils/validate.js';

const router = Router();

const ORDER_STATUSES = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];

// ---- Helpers (payments.js uses the first two) ----

export function getOwnOrder(req) {
  if (req.user.role !== 'customer') {
    throw new ForbiddenError('Only the order owner can do this');
  }

  const order = getOr404(db.orders, req.params.id, 'Order');
  if (order.userId !== req.user.id) {
    // 404 and not 403, so the user does not know that this order exists
    throw new NotFoundError(`Order ${req.params.id} not found`);
  }
  return order;
}

// pending -> paid -> shipped -> delivered
// pending or paid orders can also be cancelled
export function changeStatus(order, allowedStatuses, newStatus) {
  if (!allowedStatuses.includes(order.status)) {
    throw new ConflictError(`Order ${order.id} is ${order.status} and cannot become ${newStatus}`);
  }
  order.status = newStatus;
  order.updatedAt = now();
}

function sendOrders(req, res, orders) {
  const paging = parsePaging(req.query);
  const status = enumParam(req.query.status, 'status', ORDER_STATUSES);

  if (status !== undefined) {
    orders = orders.filter((order) => order.status === status);
  }

  const result = orders.map(orderView);
  result.sort((a, b) => b.id - a.id); // new orders first
  res.json(paginate(result, paging));
}

// ---- Customer ----

// Create an order from the cart
router.post('/orders', authenticate, requireCustomer, (req, res) => {
  const createdId = findCreatedId(req, 'POST /orders');
  if (createdId !== null) {
    const oldOrder = db.orders.find((o) => o.id === createdId);
    res.set('Idempotent-Replayed', 'true');
    return res.status(201).json(orderView(oldOrder));
  }

  const input = validate(req.body, {
    addressId: { type: 'int', required: true, min: 1 },
  });

  const address = db.addresses.find((a) => a.id === input.addressId && a.userId === req.user.id);
  if (!address) {
    throw new ValidationError('The request has invalid fields', [
      { field: 'addressId', message: 'does not exist' },
    ]);
  }

  const cart = db.carts.get(req.user.id) || [];
  if (cart.length === 0) {
    throw new ConflictError('Cannot check out an empty cart');
  }

  // First check all products, and only then change the stock.
  // Otherwise an error in the middle would leave the stock half changed.
  for (const cartItem of cart) {
    const product = db.products.find((p) => p.id === cartItem.productId);
    if (product.stock < cartItem.quantity) {
      throw new ConflictError(`Insufficient stock for product ${product.id}`);
    }
  }

  const items = [];
  let total = 0;
  for (const cartItem of cart) {
    const product = db.products.find((p) => p.id === cartItem.productId);
    product.stock -= cartItem.quantity;

    // copy name and price, because the product can change later
    items.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity: cartItem.quantity,
    });
    total += product.price * cartItem.quantity;
  }

  const time = now();
  const order = {
    id: nextId('orders'),
    userId: req.user.id,
    status: 'pending',
    items: items,
    total: total,
    currency: config.currency,
    shippingAddress: {
      line1: address.line1,
      city: address.city,
      country: address.country,
      postalCode: address.postalCode,
    },
    createdAt: time,
    updatedAt: time,
  };
  db.orders.push(order);
  db.carts.set(req.user.id, []);
  saveCreatedId(req, 'POST /orders', order.id);

  res.location(`/api/v1/orders/${order.id}`);
  res.status(201).json(orderView(order));
});

router.get('/me/orders', authenticate, requireCustomer, (req, res) => {
  const orders = db.orders.filter((order) => order.userId === req.user.id);
  sendOrders(req, res, orders);
});

// Only the owner or an admin can see the order
router.get('/orders/:id', authenticate, (req, res) => {
  const order = getOr404(db.orders, req.params.id, 'Order');
  if (req.user.role !== 'admin' && order.userId !== req.user.id) {
    throw new NotFoundError(`Order ${req.params.id} not found`);
  }
  res.json(orderView(order));
});

router.post('/orders/:id/cancel', authenticate, (req, res) => {
  const order = getOwnOrder(req);
  const wasPaid = order.status === 'paid';
  changeStatus(order, ['pending', 'paid'], 'cancelled');

  // return the products to the stock
  for (const item of order.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (product) {
      product.stock += item.quantity;
    }
  }

  // return the money
  if (wasPaid) {
    const payment = db.payments.find((p) => p.orderId === order.id && p.status === 'succeeded');
    if (payment) {
      payment.status = 'refunded';
      payment.updatedAt = now();
    }
  }

  res.json(orderView(order));
});

// ---- Admin ----

router.get('/orders', authenticate, requireAdmin, (req, res) => {
  const customerId = intParam(req.query.customerId, 'customerId', 1);

  let orders = db.orders;
  if (customerId !== undefined) {
    orders = orders.filter((order) => order.userId === customerId);
  }
  sendOrders(req, res, orders);
});

router.post('/orders/:id/ship', authenticate, requireAdmin, (req, res) => {
  const order = getOr404(db.orders, req.params.id, 'Order');
  changeStatus(order, ['paid'], 'shipped');
  res.json(orderView(order));
});

router.post('/orders/:id/deliver', authenticate, requireAdmin, (req, res) => {
  const order = getOr404(db.orders, req.params.id, 'Order');
  changeStatus(order, ['shipped'], 'delivered');
  res.json(orderView(order));
});

export default router;
