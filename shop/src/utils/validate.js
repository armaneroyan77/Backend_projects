import { BadRequestError, ValidationError } from '../errors.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Checks the request body and returns only the fields that are in rules.
//
// Example of rules:
// {
//   name: { type: 'string', required: true, maxLength: 100 },
//   price: { type: 'int', min: 0 },
// }
//
// If something is wrong, throws 422 with the list of all wrong fields.
export function validate(body, rules) {
  if (body === undefined || body === null) {
    body = {};
  }
  if (typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestError('Request body must be a JSON object');
  }

  const errors = [];
  const result = {};

  for (const field in rules) {
    const rule = rules[field];
    const value = body[field];

    if (value === undefined) {
      if (rule.required) {
        errors.push({ field: field, message: 'is required' });
      }
      continue;
    }

    const message = checkValue(value, rule);
    if (message) {
      errors.push({ field: field, message: message });
    } else {
      result[field] = cleanValue(value, rule);
    }
  }

  if (errors.length > 0) {
    throw new ValidationError('The request has invalid fields', errors);
  }
  return result;
}

// Returns an error message, or null if the value is ok.
function checkValue(value, rule) {
  if (rule.type === 'string') {
    return checkString(value, rule);
  }
  if (rule.type === 'email') {
    return checkEmail(value);
  }
  if (rule.type === 'int') {
    return checkInt(value, rule);
  }
  if (rule.type === 'enum') {
    return checkEnum(value, rule);
  }
  throw new Error(`Unknown rule type ${rule.type}`);
}

function checkString(value, rule) {
  if (typeof value !== 'string' || value.trim() === '') {
    return 'must be a non-empty string';
  }
  if (rule.minLength && value.length < rule.minLength) {
    return `must be at least ${rule.minLength} characters`;
  }
  if (rule.maxLength && value.length > rule.maxLength) {
    return `must be at most ${rule.maxLength} characters`;
  }
  return null;
}

function checkEmail(value) {
  if (typeof value !== 'string' || value.length > 254 || !EMAIL_REGEX.test(value.trim())) {
    return 'must be a valid email address';
  }
  return null;
}

// Every int rule has min, but max is optional.
function checkInt(value, rule) {
  if (rule.max !== undefined) {
    if (!Number.isInteger(value) || value < rule.min || value > rule.max) {
      return `must be an integer between ${rule.min} and ${rule.max}`;
    }
    return null;
  }

  if (!Number.isInteger(value) || value < rule.min) {
    return `must be an integer greater than or equal to ${rule.min}`;
  }
  return null;
}

function checkEnum(value, rule) {
  if (!rule.values.includes(value)) {
    return `must be one of: ${rule.values.join(', ')}`;
  }
  return null;
}

function cleanValue(value, rule) {
  if (rule.type === 'email') {
    return value.trim().toLowerCase();
  }
  // noTrim is for passwords: spaces are part of the password
  if (rule.type === 'string' && !rule.noTrim) {
    return value.trim();
  }
  return value;
}
