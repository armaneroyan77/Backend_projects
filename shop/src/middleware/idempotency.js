import { db } from '../db.js';
import { BadRequestError, ValidationError } from '../errors.js';

// If the client sends the same request twice (for example, the internet was slow),
// we must not create two orders. The client sends an Idempotency-Key header,
// and we remember what we created for that key.

function getSaveKey(req, action) {
  const key = req.get('idempotency-key');
  if (!key || key.length > 255) {
    throw new BadRequestError('Idempotency-Key header is required');
  }
  return `${req.user.id}|${action}|${key}`;
}

// Returns the id of the thing we already created, or null if this is a new request.
export function findCreatedId(req, action) {
  const saved = db.idempotency.get(getSaveKey(req, action));
  if (!saved) {
    return null;
  }

  if (saved.requestBody !== JSON.stringify(req.body ?? {})) {
    throw new ValidationError('Idempotency-Key was already used with a different request body');
  }
  return saved.resourceId;
}

// Call this only after success, so a failed request can be sent again with the same key.
export function saveCreatedId(req, action, resourceId) {
  db.idempotency.set(getSaveKey(req, action), {
    requestBody: JSON.stringify(req.body ?? {}),
    resourceId: resourceId,
  });
}
