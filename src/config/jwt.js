import jwt from 'jsonwebtoken';

/**
 * Gera o token JWT de um usuário autenticado.
 * O payload usa "sub" (id do usuário) e "role", que é o que o
 * middleware auth.middleware.js espera ao validar o token.
 * @param {{ id: number, role: 'ADMIN' | 'ALUNO' }} user
 * @returns {string} token assinado
 */
export function signToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET não está configurado');
  }

  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: /** @type {import('jsonwebtoken').SignOptions['expiresIn']} */ (
      process.env.JWT_EXPIRES_IN ?? '15m'
    ),
  });
}
