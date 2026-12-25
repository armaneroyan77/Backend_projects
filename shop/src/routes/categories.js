import { Router } from 'express';
import { db, nextId, now } from '../db.js';
import { ConflictError } from '../errors.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { categoryView } from '../serializers.js';
import { getOr404, paginate, parsePaging } from '../utils/query.js';
import { validate } from '../utils/validate.js';

const router = Router();

function findByName(name) {
  return db.categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
}

router.get('/categories', (req, res) => {
  const paging = parsePaging(req.query);
  const categories = db.categories.map(categoryView);
  categories.sort((a, b) => a.name.localeCompare(b.name));
  res.json(paginate(categories, paging));
});

router.get('/categories/:id', (req, res) => {
  const category = getOr404(db.categories, req.params.id, 'Category');
  res.json(categoryView(category));
});

// ---- Admin ----

router.post('/categories', authenticate, requireAdmin, (req, res) => {
  const input = validate(req.body, {
    name: { type: 'string', required: true, maxLength: 100 },
  });

  if (findByName(input.name)) {
    throw new ConflictError(`Category "${input.name}" already exists`);
  }

  const time = now();
  const category = {
    id: nextId('categories'),
    name: input.name,
    createdAt: time,
    updatedAt: time,
  };
  db.categories.push(category);

  res.location(`/api/v1/categories/${category.id}`);
  res.status(201).json(categoryView(category));
});

router.patch('/categories/:id', authenticate, requireAdmin, (req, res) => {
  const category = getOr404(db.categories, req.params.id, 'Category');
  const input = validate(req.body, {
    name: { type: 'string', required: true, maxLength: 100 },
  });

  const sameName = findByName(input.name);
  if (sameName && sameName.id !== category.id) {
    throw new ConflictError(`Category "${input.name}" already exists`);
  }

  category.name = input.name;
  category.updatedAt = now();
  res.json(categoryView(category));
});

router.delete('/categories/:id', authenticate, requireAdmin, (req, res) => {
  const category = getOr404(db.categories, req.params.id, 'Category');

  const product = db.products.find((p) => p.categoryId === category.id);
  if (product) {
    throw new ConflictError('Category still has products; move or delete them first');
  }

  db.categories = db.categories.filter((c) => c.id !== category.id);
  res.status(204).end();
});

export default router;
