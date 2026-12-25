import { config } from './config.js';
import { hashPassword } from './utils/password.js';

// All data is in memory, so it is lost when the server stops.
export const db = {};

// last used id of each table
let counters = {};

export function nextId(table) {
  if (counters[table] === undefined) {
    counters[table] = 0;
  }
  counters[table]++;
  return counters[table];
}

// Current time without milliseconds: 2026-12-18T07:17:59Z
export function now() {
  return new Date().toISOString().slice(0, 19) + 'Z';
}

export function resetDb() {
  db.users = [];
  db.tokens = new Map(); // token -> { userId, expiresAt }
  db.addresses = [];
  db.categories = [];
  db.products = [];
  db.reviews = [];
  db.carts = new Map(); // userId -> [{ productId, quantity }]
  db.orders = [];
  db.payments = [];
  db.idempotency = new Map(); // key -> { requestBody, resourceId }
  db.webhookEvents = new Set(); // ids of events we already processed

  counters = {};

  addAdmin();
  addCategories();
  addProducts();
}

// Sign up always creates a customer, so the admin is created here.
function addAdmin() {
  const time = now();
  db.users.push({
    id: nextId('users'),
    email: config.adminEmail,
    name: 'Admin',
    role: 'admin',
    passwordHash: hashPassword(config.adminPassword),
    createdAt: time,
    updatedAt: time,
  });
}

function addCategories() {
  const time = now();
  const names = ['Electronics', 'Books', 'Home'];

  for (const name of names) {
    db.categories.push({
      id: nextId('categories'),
      name: name,
      createdAt: time,
      updatedAt: time,
    });
  }
}

function addProducts() {
  const time = now();
  const products = [
    { name: 'Wireless Mouse', price: 8500, stock: 25, categoryId: 1 },
    { name: 'USB-C Cable', price: 2500, stock: 100, categoryId: 1 },
    { name: 'Mechanical Keyboard', price: 32000, stock: 10, categoryId: 1 },
    { name: 'Bluetooth Headphones', price: 24000, stock: 15, categoryId: 1 },
    { name: 'HD Webcam', price: 18000, stock: 0, categoryId: 1 },
    { name: 'JavaScript Basics', price: 9000, stock: 7, categoryId: 2 },
    { name: 'Backend Patterns', price: 12000, stock: 5, categoryId: 2 },
    { name: 'REST API Handbook', price: 15000, stock: 3, categoryId: 2 },
    { name: 'Coffee Mug', price: 3500, stock: 40, categoryId: 3 },
    { name: 'Desk Lamp', price: 11000, stock: 12, categoryId: 3 },
  ];

  for (const product of products) {
    db.products.push({
      id: nextId('products'),
      name: product.name,
      price: product.price,
      currency: config.currency,
      stock: product.stock,
      categoryId: product.categoryId,
      createdAt: time,
      updatedAt: time,
    });
  }
}

resetDb();
