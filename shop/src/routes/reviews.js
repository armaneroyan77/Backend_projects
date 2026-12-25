import { Router } from 'express';
import { db, nextId, now } from '../db.js';
import { ConflictError, ForbiddenError } from '../errors.js';
import { authenticate, requireCustomer } from '../middleware/auth.js';
import { reviewView } from '../serializers.js';
import { getOr404, paginate, parsePaging } from '../utils/query.js';
import { validate } from '../utils/validate.js';

const router = Router();

router.get('/products/:id/reviews', (req, res) => {
  const product = getOr404(db.products, req.params.id, 'Product');
  const paging = parsePaging(req.query);

  const reviews = db.reviews.filter((r) => r.productId === product.id);
  reviews.sort((a, b) => b.id - a.id); // new reviews first

  res.json(paginate(reviews.map(reviewView), paging));
});

router.get('/reviews/:id', (req, res) => {
  const review = getOr404(db.reviews, req.params.id, 'Review');
  res.json(reviewView(review));
});

router.post('/products/:id/reviews', authenticate, requireCustomer, (req, res) => {
  const product = getOr404(db.products, req.params.id, 'Product');
  const input = validate(req.body, {
    rating: { type: 'int', required: true, min: 1, max: 5 },
    text: { type: 'string', required: true, maxLength: 2000 },
  });

  // one customer can write only one review for a product
  const oldReview = db.reviews.find((r) => r.productId === product.id && r.userId === req.user.id);
  if (oldReview) {
    throw new ConflictError('You have already reviewed this product');
  }

  const review = {
    id: nextId('reviews'),
    productId: product.id,
    userId: req.user.id,
    rating: input.rating,
    text: input.text,
    createdAt: now(),
  };
  db.reviews.push(review);

  res.location(`/api/v1/reviews/${review.id}`);
  res.status(201).json(reviewView(review));
});

router.delete('/reviews/:id', authenticate, (req, res) => {
  const review = getOr404(db.reviews, req.params.id, 'Review');
  if (req.user.role !== 'admin' && review.userId !== req.user.id) {
    throw new ForbiddenError('You can only delete your own reviews');
  }

  db.reviews = db.reviews.filter((r) => r.id !== review.id);
  res.status(204).end();
});

export default router;
