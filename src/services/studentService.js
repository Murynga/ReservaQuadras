import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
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

const studentInclude = {
  usuario: { select: publicUserFields },
};

/**
 * @typedef {{ nome: string, emailInstitucional: string, senha: string, curso: string, numMatricula: string }} DadosAluno
 * @typedef {Partial<DadosAluno>} AtualizacaoAluno
 */

/**
 * @param {Partial<DadosAluno>} [dados]
 */
export async function registerStudent(dados = {}) {
  const { nome, emailInstitucional, senha, curso, numMatricula } = dados;
  if (
    typeof nome !== 'string' ||
    !nome.trim() ||
    !isValidEmail(emailInstitucional) ||
    typeof senha !== 'string' ||
    senha.length < 8 ||
    typeof curso !== 'string' ||
    !curso.trim() ||
    typeof numMatricula !== 'string' ||
    !numMatricula.trim()
  ) {
    throw badRequest('Dados do aluno inválidos');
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
        role: 'ALUNO',
        aluno: { create: { curso, numMatricula } },
      },
      select: {
        id: true,
        nome: true,
        emailInstitucional: true,
        role: true,
        criadoEm: true,
        aluno: {
          select: { curso: true, numMatricula: true, usuarioId: true },
        },
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw conflict('E-mail ou matrícula já cadastrados');
    }

    throw error;
  }
}

export async function listStudents() {
  return prisma.aluno.findMany({
    include: studentInclude,
  });
}

/**
 * @param {unknown} idValue
 */
export async function getStudentById(idValue) {
  const usuarioId = parsePositiveId(idValue);
  if (usuarioId === null) {
    throw badRequest('ID inválido');
  }

  const student = await prisma.aluno.findUnique({
    where: { usuarioId },
    include: {
      ...studentInclude,
      reservas: true,
    },
  });
  if (!student) {
    throw notFound('Aluno não encontrado');
  }

  return student;
}

/**
 * @param {unknown} idValue
 * @param {AtualizacaoAluno} input
 */
export async function updateStudent(idValue, input) {
  const usuarioId = parsePositiveId(idValue);
  if (usuarioId === null) {
    throw badRequest('ID inválido');
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw badRequest('Dados do aluno inválidos');
  }

  const { nome, emailInstitucional, senha, curso, numMatricula } = input;
  const fields = { nome, emailInstitucional, senha, curso, numMatricula };
  if (Object.values(fields).every((value) => value === undefined)) {
    throw badRequest('Nenhum dado para atualizar');
  }
  if (nome !== undefined && (typeof nome !== 'string' || !nome.trim())) {
    throw badRequest('Nome inválido');
  }
  if (emailInstitucional !== undefined && !isValidEmail(emailInstitucional)) {
    throw badRequest('E-mail inválido');
  }
  if (senha !== undefined && (typeof senha !== 'string' || senha.length < 8)) {
    throw badRequest('Senha inválida');
  }
  if (curso !== undefined && (typeof curso !== 'string' || !curso.trim())) {
    throw badRequest('Curso inválido');
  }
  if (
    numMatricula !== undefined &&
    (typeof numMatricula !== 'string' || !numMatricula.trim())
  ) {
    throw badRequest('Matrícula inválida');
  }

  const existing = await prisma.aluno.findUnique({
    where: { usuarioId },
    select: { usuarioId: true },
  });
  if (!existing) {
    throw notFound('Aluno não encontrado');
  }

  const data = {};
  if (curso !== undefined) data.curso = curso;
  if (numMatricula !== undefined) data.numMatricula = numMatricula;

  const usuarioUpdate = {};
  if (nome !== undefined) usuarioUpdate.nome = nome;
  if (emailInstitucional !== undefined) {
    usuarioUpdate.emailInstitucional = emailInstitucional;
  }
  if (senha !== undefined) {
    usuarioUpdate.senha = await bcrypt.hash(
      senha,
      Number(process.env.BCRYPT_SALT_ROUNDS ?? 10),
    );
  }
  if (Object.keys(usuarioUpdate).length > 0) {
    data.usuario = { update: usuarioUpdate };
  }

  try {
    return await prisma.aluno.update({
      where: { usuarioId },
      data,
      include: studentInclude,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw conflict('E-mail ou matrícula já cadastrados');
    }

    throw error;
  }
}

/**
 * @param {unknown} idValue
 */
export async function deleteStudent(idValue) {
  const id = parsePositiveId(idValue);
  if (id === null) {
    throw badRequest('ID inválido');
  }

  const existing = await prisma.aluno.findUnique({
    where: { usuarioId: id },
    select: { usuarioId: true },
  });
  if (!existing) {
    throw notFound('Aluno não encontrado');
  }

  try {
    return await prisma.usuario.delete({
      where: { id },
      select: {
        id: true,
        nome: true,
        emailInstitucional: true,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2003'
    ) {
      throw conflict('Não é possível remover um aluno com reservas vinculadas');
    }

    throw error;
  }
}
