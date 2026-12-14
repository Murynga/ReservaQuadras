import prisma from '../prisma.js';
import {
  badRequest,
  conflict,
  notFound,
  parseDate,
  parsePositiveId,
} from './serviceError.js';

const courtStatuses = ['DISPONIVEL', 'INDISPONIVEL', 'MANUTENCAO'];

export async function listCourts() {
  return prisma.quadra.findMany();
}

export async function getCourtById(idValue) {
  const id = parsePositiveId(idValue);
  if (id === null) throw badRequest('ID inválido');

  const court = await prisma.quadra.findUnique({ where: { id } });
  if (!court) throw notFound('Quadra não encontrada');

  return court;
}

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

function photoPath(photo) {
  if (!photo) return undefined;
  if (typeof photo === 'string') return photo;
  if (typeof photo.path === 'string') return photo.path;
  if (typeof photo.filename === 'string') return photo.filename;
  throw badRequest('Arquivo de foto inválido');
}

function courtData(input, photo) {
  const data = {};
  for (const field of ['nome', 'local', 'descricao', 'status']) {
    if (input[field] !== undefined) data[field] = input[field];
  }

  if ('nome' in data && (typeof data.nome !== 'string' || !data.nome.trim())) {
    throw badRequest('Nome da quadra inválido');
  }
  if ('local' in data && (typeof data.local !== 'string' || !data.local.trim())) {
    throw badRequest('Local da quadra inválido');
  }
  if (
    'descricao' in data &&
    data.descricao !== null &&
    typeof data.descricao !== 'string'
  ) {
    throw badRequest('Descrição da quadra inválida');
  }
  if ('status' in data && !courtStatuses.includes(data.status)) {
    throw badRequest('Status da quadra inválido');
  }

  const foto = photoPath(photo);
  if (foto !== undefined) data.foto = foto;
  return data;
}

export async function createCourt(input, photo) {
  if (
    typeof input?.nome !== 'string' ||
    !input.nome.trim() ||
    typeof input.local !== 'string' ||
    !input.local.trim()
  ) {
    throw badRequest('Nome e local da quadra são obrigatórios');
  }

  return prisma.quadra.create({
    data: courtData(input, photo),
  });
}

export async function updateCourt(idValue, input, photo) {
  const id = parsePositiveId(idValue);
  if (id === null) throw badRequest('ID inválido');

  const existing = await prisma.quadra.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound('Quadra não encontrada');

  if (!input || typeof input !== 'object') {
    throw badRequest('Dados da quadra inválidos');
  }

  return prisma.quadra.update({
    where: { id },
    data: courtData(input, photo),
  });
}

export async function deleteCourt(idValue) {
  const id = parsePositiveId(idValue);
  if (id === null) throw badRequest('ID inválido');

  const existing = await prisma.quadra.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound('Quadra não encontrada');

  try {
    await prisma.quadra.delete({ where: { id } });
  } catch (error) {
    if (error.code === 'P2003') {
      throw conflict('Não é possível remover uma quadra com reservas vinculadas');
    }

    throw error;
  }
}
