import { TooManyRequestsError } from '../errors.js';

const ONE_MINUTE = 60 * 1000;

// Each IP address can send only `limit` requests per minute.
export function rateLimiter(limit) {
  const clients = new Map(); // ip -> { count, resetAt }

  return (req, res, next) => {
    const time = Date.now();

    // delete old clients so the map does not grow forever
    if (clients.size > 10000) {
      for (const [ip, client] of clients) {
        if (client.resetAt <= time) {
          clients.delete(ip);
        }
      }
    }

    let client = clients.get(req.ip);
    if (!client || client.resetAt <= time) {
      client = { count: 0, resetAt: time + ONE_MINUTE };
      clients.set(req.ip, client);
    }

    client.count++;

    if (client.count > limit) {
      const seconds = Math.ceil((client.resetAt - time) / 1000);
      res.set('Retry-After', String(seconds));
      throw new TooManyRequestsError('Too many requests, try again later');
    }
    next();
  };
}
