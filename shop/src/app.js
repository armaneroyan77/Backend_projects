import express from 'express';
import { config } from './config.js';
import { errorHandler, NotFoundError } from './errors.js';
import { rateLimiter } from './middleware/rateLimit.js';
import accountRouter from './routes/account.js';
import authRouter from './routes/auth.js';
import cartRouter from './routes/cart.js';
import categoriesRouter from './routes/categories.js';
import ordersRouter from './routes/orders.js';
import paymentsRouter from './routes/payments.js';
import productsRouter from './routes/products.js';
import reviewsRouter from './routes/reviews.js';

// The payment webhook needs the original body to check the signature, so we save it.
function saveRawBody(req, res, buffer) {
  req.rawBody = buffer;
}

export function createApp(options = {}) {
  const app = express();
  app.disable('x-powered-by');

  const limit = options.rateLimitPerMinute ?? config.rateLimitPerMinute;
  app.use(rateLimiter(limit));
  app.use(express.json({ limit: '100kb', verify: saveRawBody }));

  app.use('/api/v1', authRouter);
  app.use('/api/v1', accountRouter);
  app.use('/api/v1', categoriesRouter);
  app.use('/api/v1', productsRouter);
  app.use('/api/v1', reviewsRouter);
  app.use('/api/v1', cartRouter);
  app.use('/api/v1', ordersRouter);
  app.use('/api/v1', paymentsRouter);

  // no route matched
  app.use((req, res) => {
    throw new NotFoundError(`No route for ${req.method} ${req.path}`);
  });

  // must be the last one
  app.use(errorHandler);

  return app;
}
