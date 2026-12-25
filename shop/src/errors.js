// All error handling of the API is in this file.
//
// There are two kinds of errors:
// 1. Expected errors - we know they can happen (wrong input, no token, not found...).
//    We throw them ourselves with the classes below, and the client sees the message.
// 2. Unexpected errors - bugs. The client only sees "500", and we print the error in the console.
//
// To add a new expected error:
// - our own error: make a new class that extends AppError
// - an error from a library: add a new "if" in getExpectedError

// ---- Expected errors ----

export class AppError extends Error {
  constructor(status, title, message) {
    super(message);
    this.status = status;
    this.title = title;
  }
}

export class BadRequestError extends AppError {
  constructor(message) {
    super(400, 'Bad Request', message);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message) {
    super(401, 'Unauthorized', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message) {
    super(403, 'Forbidden', message);
  }
}

export class NotFoundError extends AppError {
  constructor(message) {
    super(404, 'Not Found', message);
  }
}

export class ConflictError extends AppError {
  constructor(message) {
    super(409, 'Conflict', message);
  }
}

// errors is a list of wrong fields: [{ field: 'name', message: 'is required' }]
export class ValidationError extends AppError {
  constructor(message, errors) {
    super(422, 'Validation Failed', message);
    this.errors = errors;
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message) {
    super(429, 'Too Many Requests', message);
  }
}

// ---- Error handling ----

// Returns an AppError if we expected this error, or null if we did not.
function getExpectedError(err) {
  // we threw it ourselves
  if (err instanceof AppError) {
    return err;
  }

  // errors from express.json()
  if (err.type === 'entity.parse.failed') {
    return new BadRequestError('Request body is not valid JSON');
  }
  if (err.status === 413) {
    return new AppError(413, 'Payload Too Large', err.message);
  }
  if (err.status === 415) {
    return new AppError(415, 'Unsupported Media Type', err.message);
  }

  // other client errors from express, for example a broken URL like /products/%ZZ
  if (err.status >= 400 && err.status < 500) {
    return new AppError(err.status, 'Bad Request', err.message);
  }

  return null;
}

// Express knows this is an error handler because it has 4 parameters.
export function errorHandler(err, req, res, next) {
  // the response has already started, so we can't send another one
  if (res.headersSent) {
    return next(err);
  }

  let error = getExpectedError(err);

  if (error === null) {
    console.error(err);
    error = new AppError(500, 'Internal Server Error', 'An unexpected error occurred');
  }

  // Problem Details format (RFC 9457)
  const body = {
    type: 'about:blank',
    title: error.title,
    status: error.status,
    detail: error.message,
    instance: req.originalUrl.split('?')[0],
  };
  if (error.errors) {
    body.errors = error.errors;
  }

  res.status(error.status);
  res.type('application/problem+json');
  res.json(body);
}
