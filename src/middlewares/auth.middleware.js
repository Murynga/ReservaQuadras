import jwt from 'jsonwebtoken';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError.js';

const validRoles = new Set(['ADMIN', 'ALUNO']);

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} _res
 * @param {import('express').NextFunction} next
 */
export function authenticate(req, _res, next) {
  const authorization = req.get('Authorization');
  const match = typeof authorization === 'string'
    ? authorization.match(/^Bearer\s+(.+)$/i)
    : null;

  if (!match) {
    return next(new UnauthorizedError('Token não informado'));
  }
  if (!process.env.JWT_SECRET) {
    return next(new Error('JWT_SECRET não está configurado'));
  }

  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET);
    if (
      typeof payload !== 'object' ||
      payload === null ||
      !validRoles.has(payload.role) ||
      !/^\d+$/.test(String(payload.sub)) ||
      !Number.isSafeInteger(Number(payload.sub)) ||
      Number(payload.sub) <= 0
    ) {
      return next(new UnauthorizedError('Token inválido'));
    }

    req.user = { id: Number(payload.sub), role: payload.role };
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return next(new UnauthorizedError('Token inválido'));
    }

    return next(error);
  }
}

/**
 * @param {...('ADMIN' | 'ALUNO')} allowedRoles
 * @returns {import('express').RequestHandler}
 */
export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Autenticação necessária'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError('Acesso proibido'));
    }

    return next();
  };
}

/**
 * @param {import('express').Request} req
 * @returns {{ id: number, role: 'ADMIN' | 'ALUNO' }}
 */
export function getAuthenticatedUser(req) {
  if (!req.user) {
    throw new UnauthorizedError('Autenticação necessária');
  }
  return req.user;
}
