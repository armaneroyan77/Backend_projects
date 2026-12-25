import { BadRequestError, NotFoundError } from '../errors.js';

// Functions for reading query parameters.
// They return undefined if the parameter was not sent, and throw 400 if it is wrong.

export function intParam(value, name, min, max) {
  if (value === undefined) {
    return undefined;
  }
  // only digits
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new BadRequestError(`${name} must be an integer`);
  }

  const number = Number(value);
  if (max !== undefined && (number < min || number > max)) {
    throw new BadRequestError(`${name} must be between ${min} and ${max}`);
  }
  if (number < min) {
    throw new BadRequestError(`${name} must be at least ${min}`);
  }
  return number;
}

export function boolParam(value, name) {
  if (value === undefined) {
    return undefined;
  }
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  throw new BadRequestError(`${name} must be true or false`);
}

export function enumParam(value, name, allowedValues) {
  if (value === undefined) {
    return undefined;
  }
  if (!allowedValues.includes(value)) {
    throw new BadRequestError(`${name} must be one of: ${allowedValues.join(', ')}`);
  }
  return value;
}

export function stringParam(value, name) {
  if (value === undefined) {
    return undefined;
  }
  // ?q=a&q=b gives an array
  if (typeof value !== 'string') {
    throw new BadRequestError(`${name} must be a single string`);
  }
  return value.trim();
}

export function parsePaging(query) {
  const page = intParam(query.page, 'page', 1) ?? 1;
  const limit = intParam(query.limit, 'limit', 1, 100) ?? 20;
  return { page, limit };
}

export function paginate(items, paging) {
  const page = paging.page;
  const limit = paging.limit;
  const start = (page - 1) * limit;

  return {
    data: items.slice(start, start + limit),
    meta: {
      page: page,
      limit: limit,
      total: items.length,
      totalPages: Math.ceil(items.length / limit),
    },
  };
}

// id comes from the URL, so it is a string. name is only for the error message.
export function getOr404(list, id, name) {
  const item = list.find((element) => String(element.id) === id);
  if (!item) {
    throw new NotFoundError(`${name} ${id} not found`);
  }
  return item;
}
