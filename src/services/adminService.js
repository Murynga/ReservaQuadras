import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import prisma from '../prisma.js';
import { hashPassword } from '../config/password.js';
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

/**
 * @typedef {{ nome: string, emailInstitucional: string, senha: string }} DadosAdmin
 * @typedef {{ nome?: string, emailInstitucional?: string, senha?: string }} AtualizacaoAdmin
 */

export async function listUsers() {
  return prisma.usuario.findMany({ select: publicUserFields });
}

/**
 * @param {unknown} idValue
 */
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

/**
 * @param {Partial<DadosAdmin>} [dados]
 */
export async function createAdmin(dados = {}) {
  const { nome, emailInstitucional, senha } = dados;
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
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw conflict('E-mail já cadastrado');
    }

    throw error;
  }
}

/**
 * @param {unknown} idValue
 * @param {AtualizacaoAdmin} body
 */
export async function updateAdmin(idValue, body) {
  const id = parsePositiveId(idValue);
  if (id === null) {
    throw badRequest('ID inválido');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('Dados do administrador inválidos');
  }

  const camposPermitidos = new Set(['nome', 'emailInstitucional', 'senha']);
  const campos = Object.keys(body);
  if (
    campos.length === 0 ||
    campos.some((campo) => !camposPermitidos.has(campo))
  ) {
    throw badRequest('Campos permitidos: nome, emailInstitucional e senha');
  }

  if (
    Object.prototype.hasOwnProperty.call(body, 'nome') &&
    (typeof body.nome !== 'string' || !body.nome.trim())
  ) {
    throw badRequest('Nome inválido');
  }
  if (
    Object.prototype.hasOwnProperty.call(body, 'emailInstitucional') &&
    !isValidEmail(body.emailInstitucional)
  ) {
    throw badRequest('E-mail inválido');
  }
  if (
    Object.prototype.hasOwnProperty.call(body, 'senha') &&
    (typeof body.senha !== 'string' || body.senha.length < 8)
  ) {
    throw badRequest('Senha inválida: mínimo de 8 caracteres');
  }

  const usuario = await prisma.usuario.findUnique({
    where: { id },
    select: { id: true, role: true },
  });
  if (!usuario || usuario.role !== 'ADMIN') {
    throw notFound('Administrador não encontrado');
  }

  const data = {};
  if (
    Object.prototype.hasOwnProperty.call(body, 'nome') &&
    typeof body.nome === 'string'
  ) {
    data.nome = body.nome.trim();
  }
  if (
    Object.prototype.hasOwnProperty.call(body, 'emailInstitucional') &&
    typeof body.emailInstitucional === 'string'
  ) {
    data.emailInstitucional = body.emailInstitucional;
  }
  if (
    Object.prototype.hasOwnProperty.call(body, 'senha') &&
    typeof body.senha === 'string'
  ) {
    data.senha = await hashPassword(body.senha);
  }

  try {
    return await prisma.usuario.update({
      where: { id },
      data,
      select: publicUserFields,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw conflict('E-mail já cadastrado');
    }
    throw error;
  }
}

/**
 * @param {unknown} idValue
 * @param {number} authenticatedUserId
 */
export async function removeAdmin(idValue, authenticatedUserId) {
  const id = parsePositiveId(idValue);
  if (id === null) {
    throw badRequest('ID inválido');
  }

  const usuario = await prisma.usuario.findUnique({
    where: { id },
    select: { id: true, nome: true, emailInstitucional: true, role: true },
  });
  if (!usuario || usuario.role !== 'ADMIN') {
    throw notFound('Administrador não encontrado');
  }
  if (id === authenticatedUserId) {
    throw conflict('Administrador não pode apagar a própria conta');
  }

  return prisma.usuario.delete({
    where: { id },
    select: {
      id: true,
      nome: true,
      emailInstitucional: true,
    },
  });
}
