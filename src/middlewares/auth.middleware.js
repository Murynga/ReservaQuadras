import jwt from 'jsonwebtoken';

const validRoles = new Set(['ADMIN', 'ALUNO']);

export function authenticate(req, res, next) {
  const authorization = req.get('Authorization');
  const match = typeof authorization === 'string'
    ? authorization.match(/^Bearer\s+(.+)$/i)
    : null;

  if (!match) {
    return res.status(401).json({ success: false, message: 'Token não informado' });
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
      return res.status(401).json({ success: false, message: 'Token inválido' });
    }

    req.user = { id: Number(payload.sub), role: payload.role };
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ success: false, message: 'Token inválido' });
    }

    return next(error);
  }
}

export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Autenticação necessária' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Acesso proibido' });
    }

    return next();
  };
}
