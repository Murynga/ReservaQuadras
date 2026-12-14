import { Prisma } from '@prisma/client';
import prisma from '../prisma.js';
import {
  badRequest,
  conflict,
  notFound,
  parseDate,
  parsePositiveId,
} from './serviceError.js';
import { enviarFotoQuadra } from './uploadService.js';

const courtStatuses = /** @type {const} */ ([
  'DISPONIVEL',
  'INDISPONIVEL',
  'MANUTENCAO',
]);

/**
 * @param {unknown} value
 * @returns {value is typeof courtStatuses[number]}
 */
function isCourtStatus(value) {
  return typeof value === 'string' &&
    courtStatuses.some((status) => status === value);
}

/**
 * @typedef {{ nome?: unknown, local?: unknown, descricao?: unknown, status?: unknown }} EntradaQuadra
 * @typedef {Partial<Prisma.QuadraUncheckedCreateInput>} DadosQuadra
 */

export async function listCourts() {
  return prisma.quadra.findMany();
}

/**
 * @param {unknown} idValue
 */
export async function getCourtById(idValue) {
  const id = parsePositiveId(idValue);
  if (id === null) throw badRequest('ID inválido');

  const court = await prisma.quadra.findUnique({ where: { id } });
  if (!court) throw notFound('Quadra não encontrada');

  return court;
}

/**
 * @param {unknown} idValue
 * @param {unknown} dateValue
 */
export async function getCourtSchedule(idValue, dateValue) {
  const id = parsePositiveId(idValue);
  if (id === null) throw badRequest('ID inválido');

  const date = parseDate(dateValue);
  if (!date) throw badRequest('Data inválida');

  const court = await prisma.quadra.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!court) throw notFound('Quadra não encontrada');

  const reservations = await prisma.reserva.findMany({
    where: { idQuadra: id, data: date, status: 'ATIVA' },
    select: { hora: true, duracao: true },
    orderBy: { hora: 'asc' },
  });

  return { data: date, reservas: reservations };
}

/**
 * @param {unknown} input
 * @returns {DadosQuadra}
 */
function courtData(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw badRequest('Dados da quadra inválidos');
  }

  const campos = /** @type {Record<string, unknown>} */ (input);
  /** @type {DadosQuadra} */
  const data = {};

  if (campos.nome !== undefined) {
    if (typeof campos.nome !== 'string' || !campos.nome.trim()) {
      throw badRequest('Nome da quadra inválido');
    }
    data.nome = campos.nome;
  }
  if (campos.local !== undefined) {
    if (typeof campos.local !== 'string' || !campos.local.trim()) {
      throw badRequest('Local da quadra inválido');
    }
    data.local = campos.local;
  }
  if (campos.descricao !== undefined) {
    if (campos.descricao !== null && typeof campos.descricao !== 'string') {
      throw badRequest('Descrição da quadra inválida');
    }
    data.descricao = campos.descricao;
  }
  if (campos.status !== undefined) {
    if (!isCourtStatus(campos.status)) {
      throw badRequest('Status da quadra inválido');
    }
    data.status = campos.status;
  }

  return data;
}

/**
 * @param {DadosQuadra} data
 * @param {Express.Multer.File | undefined} photo
 */
async function setCourtPhoto(data, photo) {
  if (!photo) return;
  if (
    !Buffer.isBuffer(photo.buffer) ||
    typeof photo.tipoDetectado !== 'string'
  ) {
    throw badRequest('Arquivo de foto inválido');
  }

  data.foto = await enviarFotoQuadra(photo.buffer, photo.tipoDetectado);
}

/**
 * @param {unknown} input
 * @param {Express.Multer.File | undefined} [photo]
 */
export async function createCourt(input, photo) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw badRequest('Nome e local da quadra são obrigatórios');
  }
  const campos = /** @type {Record<string, unknown>} */ (input);
  const nome = campos.nome;
  const local = campos.local;
  if (
    typeof nome !== 'string' ||
    !nome.trim() ||
    typeof local !== 'string' ||
    !local.trim()
  ) {
    throw badRequest('Nome e local da quadra são obrigatórios');
  }

  const data = courtData(input);
  await setCourtPhoto(data, photo);
  return prisma.quadra.create({
    data: { ...data, nome, local },
  });
}

/**
 * @param {unknown} idValue
 * @param {unknown} input
 * @param {Express.Multer.File | undefined} [photo]
 */
export async function updateCourt(idValue, input, photo) {
  const id = parsePositiveId(idValue);
  if (id === null) throw badRequest('ID inválido');

  const data = courtData(input);
  const existing = await prisma.quadra.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound('Quadra não encontrada');

  await setCourtPhoto(data, photo);
  return prisma.quadra.update({ where: { id }, data });
}

/**
 * @param {unknown} idValue
 */
export async function deleteCourt(idValue) {
  const id = parsePositiveId(idValue);
  if (id === null) throw badRequest('ID inválido');

  const existing = await prisma.quadra.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound('Quadra não encontrada');

  try {
    await prisma.quadra.delete({ where: { id } });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2003'
    ) {
      throw conflict('Não é possível remover uma quadra com reservas vinculadas');
    }

    throw error;
  }
}
