import { Router } from 'express';
import { config } from '../config.js';
import { db, nextId, now } from '../db.js';
import { BadRequestError, ValidationError } from '../errors.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { productView } from '../serializers.js';
import {
  boolParam,
  enumParam,
  getOr404,
  intParam,
  paginate,
  parsePaging,
  stringParam,
} from '../utils/query.js';
import { validate } from '../utils/validate.js';

const router = Router();

const SORT_VALUES = ['name', '-name', 'price', '-price'];

function sortProducts(products, sort) {
  // if two products are equal, the smaller id goes first
  if (sort === 'name') {
    products.sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
  } else if (sort === '-name') {
    products.sort((a, b) => b.name.localeCompare(a.name) || a.id - b.id);
  } else if (sort === 'price') {
    products.sort((a, b) => a.price - b.price || a.id - b.id);
  } else if (sort === '-price') {
    products.sort((a, b) => b.price - a.price || a.id - b.id);
  }
}

// GET /products?categoryId=&minPrice=&maxPrice=&inStock=&q=&sort=&page=&limit=
router.get('/products', (req, res) => {
  const paging = parsePaging(req.query);
  const categoryId = intParam(req.query.categoryId, 'categoryId', 1);
  const minPrice = intParam(req.query.minPrice, 'minPrice', 0);
  const maxPrice = intParam(req.query.maxPrice, 'maxPrice', 0);
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new BadRequestError('minPrice must be less than or equal to maxPrice');
  }
  const inStock = boolParam(req.query.inStock, 'inStock');
  const search = stringParam(req.query.q, 'q');
  const sort = enumParam(req.query.sort, 'sort', SORT_VALUES) ?? 'name';

  let products = db.products.map(productView);

  if (categoryId !== undefined) {
    products = products.filter((p) => p.categoryId === categoryId);
  }
  if (minPrice !== undefined) {
    products = products.filter((p) => p.price >= minPrice);
  }
  if (maxPrice !== undefined) {
    products = products.filter((p) => p.price <= maxPrice);
  }
  if (inStock === true) {
    products = products.filter((p) => p.stock > 0);
  }
  if (search) {
    products = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
  }

  sortProducts(products, sort);
  res.json(paginate(products, paging));
});

router.get('/products/:id', (req, res) => {
  const product = getOr404(db.products, req.params.id, 'Product');
  res.json(productView(product));
});

// ---- Admin ----

function checkCategoryExists(categoryId) {
  const category = db.categories.find((c) => c.id === categoryId);
  if (!category) {
    throw new ValidationError('The request has invalid fields', [
      { field: 'categoryId', message: 'does not exist' },
    ]);
  }
}

router.post('/products', authenticate, requireAdmin, (req, res) => {
  const input = validate(req.body, {
    name: { type: 'string', required: true, maxLength: 200 },
    price: { type: 'int', required: true, min: 0 },
    currency: { type: 'enum', values: [config.currency] },
    stock: { type: 'int', required: true, min: 0 },
    categoryId: { type: 'int', required: true, min: 1 },
  });
  checkCategoryExists(input.categoryId);

  const time = now();
  const product = {
    id: nextId('products'),
    name: input.name,
    price: input.price,
    currency: config.currency,
    stock: input.stock,
    categoryId: input.categoryId,
    createdAt: time,
    updatedAt: time,
  };
  db.products.push(product);

  res.location(`/api/v1/products/${product.id}`);
  res.status(201).json(productView(product));
});

router.patch('/products/:id', authenticate, requireAdmin, (req, res) => {
  const product = getOr404(db.products, req.params.id, 'Product');
  const input = validate(req.body, {
    name: { type: 'string', maxLength: 200 },
    price: { type: 'int', min: 0 },
    currency: { type: 'enum', values: [config.currency] },
    stock: { type: 'int', min: 0 },
    categoryId: { type: 'int', min: 1 },
  });
  if (input.categoryId !== undefined) {
    checkCategoryExists(input.categoryId);
  }

  Object.assign(product, input);
  product.updatedAt = now();
  res.json(productView(product));
});

router.delete('/products/:id', authenticate, requireAdmin, (req, res) => {
  const product = getOr404(db.products, req.params.id, 'Product');

  db.products = db.products.filter((p) => p.id !== product.id);
  db.reviews = db.reviews.filter((r) => r.productId !== product.id);

  // remove the product from all carts
  for (const [userId, items] of db.carts) {
    const newItems = items.filter((item) => item.productId !== product.id);
    db.carts.set(userId, newItems);
  }

  res.status(204).end();
});

export default router;
