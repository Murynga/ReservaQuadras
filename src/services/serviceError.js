import { AppError } from '../errors/AppError.js';

export class ServiceError extends AppError {
  /**
   * @param {string} message
   * @param {number} statusCode
   * @param {string} code
   */
  constructor(message, statusCode, code) {
    super(message, statusCode);
    this.code = code;
  }
}

/** @param {string} message */
export function badRequest(message) {
  return new ServiceError(message, 400, 'BAD_REQUEST');
}

/** @param {string} message */
export function forbidden(message) {
  return new ServiceError(message, 403, 'FORBIDDEN');
}

/** @param {string} message */
export function notFound(message) {
  return new ServiceError(message, 404, 'NOT_FOUND');
}

/** @param {string} message */
export function conflict(message) {
  return new ServiceError(message, 409, 'CONFLICT');
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
export function parsePositiveId(value) {
  if (
    typeof value !== 'number' &&
    (typeof value !== 'string' || !/^\d+$/.test(value))
  ) {
    return null;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * @param {unknown} value
 * @returns {value is string}
 */
export function isValidEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * @param {unknown} value
 * @returns {Date | null}
 */
export function parseDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }

  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return parsed;
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
export function parseTime(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return null;
  }

  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
export function parsePositiveInteger(value) {
  const parsed = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return typeof parsed === 'number' &&
    Number.isSafeInteger(parsed) &&
    parsed > 0
    ? parsed
    : null;
}
