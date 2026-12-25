import { Router } from 'express';
import { config } from '../config.js';
import { db } from '../db.js';
import { ConflictError, NotFoundError, ValidationError } from '../errors.js';
import { authenticate, requireCustomer } from '../middleware/auth.js';
import { validate } from '../utils/validate.js';

const router = Router();

function getCart(userId) {
  if (!db.carts.has(userId)) {
    db.carts.set(userId, []);
  }
  return db.carts.get(userId);
}

// The cart does not save prices, so the total always uses the current prices.
function cartView(userId) {
  const items = [];
  let total = 0;

  for (const cartItem of getCart(userId)) {
    const product = db.products.find((p) => p.id === cartItem.productId);
    const subtotal = product.price * cartItem.quantity;

    items.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity: cartItem.quantity,
      subtotal: subtotal,
    });
    total += subtotal;
  }

  return { items: items, total: total, currency: config.currency };
}

function checkStock(product, quantity) {
  if (quantity > product.stock) {
    throw new ConflictError(`Only ${product.stock} item(s) of product ${product.id} in stock`);
  }
}

function getCartItem(req) {
  const productId = req.params.productId;
  const item = getCart(req.user.id).find((i) => String(i.productId) === productId);
  if (!item) {
    throw new NotFoundError(`Product ${productId} is not in the cart`);
  }
  return item;
}

router.get('/me/cart', authenticate, requireCustomer, (req, res) => {
  res.json(cartView(req.user.id));
});

router.post('/me/cart/items', authenticate, requireCustomer, (req, res) => {
  const input = validate(req.body, {
    productId: { type: 'int', required: true, min: 1 },
    quantity: { type: 'int', required: true, min: 1, max: 1000 },
  });

  const product = db.products.find((p) => p.id === input.productId);
  if (!product) {
    throw new ValidationError('The request has invalid fields', [
      { field: 'productId', message: 'does not exist' },
    ]);
  }

  const cart = getCart(req.user.id);
  const item = cart.find((i) => i.productId === product.id);

  if (item) {
    // the product is already in the cart, so we only add the quantity
    const newQuantity = item.quantity + input.quantity;
    checkStock(product, newQuantity);
    item.quantity = newQuantity;
    res.status(200);
  } else {
    checkStock(product, input.quantity);
    cart.push({ productId: product.id, quantity: input.quantity });
    res.status(201);
  }

  res.json(cartView(req.user.id));
});

router.patch('/me/cart/items/:productId', authenticate, requireCustomer, (req, res) => {
  const item = getCartItem(req);
  const input = validate(req.body, {
    quantity: { type: 'int', required: true, min: 1, max: 1000 },
  });

  const product = db.products.find((p) => p.id === item.productId);
  checkStock(product, input.quantity);

  item.quantity = input.quantity;
  res.json(cartView(req.user.id));
});

router.delete('/me/cart/items/:productId', authenticate, requireCustomer, (req, res) => {
  const item = getCartItem(req);
  const newCart = getCart(req.user.id).filter((i) => i.productId !== item.productId);
  db.carts.set(req.user.id, newCart);
  res.status(204).end();
});

// Empty the cart
router.delete('/me/cart/items', authenticate, requireCustomer, (req, res) => {
  db.carts.set(req.user.id, []);
  res.status(204).end();
});

export default router;
