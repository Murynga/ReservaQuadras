import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../../src/prisma.js';

const createdIds = [];

/**
 * Cria direto no banco de testes um usuário (ADMIN ou ALUNO) e devolve um token válido.
 * Não depende das rotas de auth, então serve de preparação para qualquer teste.
 * @param {{papel?: 'ADMIN'|'ALUNO', senha?: string}} [options]
 * @returns {Promise<{user: object, senha: string, token: string, auth: {Authorization: string}}>}
 */
export async function createAuthUser({
  papel = 'ALUNO',
  senha = 'senha-de-teste-123',
} = {}) {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const rounds = Number(process.env.BCRYPT_SALT_ROUNDS ?? 4);

  const data = {
    nome: `Auth ${papel}`,
    emailInstitucional: `auth-${papel.toLowerCase()}-${suffix}@example.com`,
    senha: await bcrypt.hash(senha, rounds),
    role: papel,
  };

  // Cada papel tem a sua tabela de especialização (mesmo id do Usuario)
  if (papel === 'ALUNO') {
    data.aluno = {
      create: { curso: 'Sistemas de Informação', numMatricula: `mat-${suffix}` },
    };
  } else {
    data.admin = { create: {} };
  }

  const user = await prisma.usuario.create({
    data,
    select: { id: true, emailInstitucional: true, role: true },
  });
  createdIds.push(user.id);

  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN ?? '15m',
  });

  return { user, senha, token, auth: { Authorization: `Bearer ${token}` } };
}

/** Remove somente os usuários criados por createAuthUser (aluno/admin saem por cascata). */
export async function removeAuthUsers() {
  await prisma.usuario.deleteMany({ where: { id: { in: createdIds.splice(0) } } });
}