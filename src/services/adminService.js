import bcrypt from 'bcryptjs';
import prisma from '../prisma.js';
import {
  badRequest,
  conflict,
  isValidEmail,
  notFound,
  parsePositiveId,
} from './serviceError.js';

const publicUserFields = {
  id: true,
  nome: true,
  emailInstitucional: true,
  role: true,
  criadoEm: true,
};

export async function listUsers() {
  return prisma.usuario.findMany({ select: publicUserFields });
}

export async function getUserById(idValue) {
  const id = parsePositiveId(idValue);
  if (id === null) {
    throw badRequest('ID inválido');
  }

  const user = await prisma.usuario.findUnique({
    where: { id },
    select: publicUserFields,
  });
  if (!user) {
    throw notFound('Usuário não encontrado');
  }

  return user;
}

export async function createAdmin({ nome, emailInstitucional, senha }) {
  if (
    typeof nome !== 'string' ||
    !nome.trim() ||
    !isValidEmail(emailInstitucional) ||
    typeof senha !== 'string' ||
    senha.length < 8
  ) {
    throw badRequest('Dados do administrador inválidos');
  }

  const senhaHash = await bcrypt.hash(
    senha,
    Number(process.env.BCRYPT_SALT_ROUNDS ?? 10),
  );

  try {
    return await prisma.usuario.create({
      data: {
        nome,
        emailInstitucional,
        senha: senhaHash,
        role: 'ADMIN',
        admin: { create: {} },
      },
      select: publicUserFields,
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw conflict('E-mail já cadastrado');
    }

    throw error;
  }
}
