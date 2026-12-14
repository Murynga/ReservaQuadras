import prisma from '../prisma.js';
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
  parseDate,
  parsePositiveId,
  parsePositiveInteger,
  parseTime,
} from './serviceError.js';

function readReservationInput(input, { partial = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw badRequest('Dados da reserva incompletos');
  }

  const data = {};
  const fields = ['idQuadra', 'data', 'hora', 'duracao', 'qtdParticipantes', 'descricao'];

  for (const field of fields) {
    if (input[field] !== undefined) {
      data[field] = input[field];
    }
  }

  if (!partial) {
    const required = ['idQuadra', 'data', 'hora', 'duracao', 'qtdParticipantes'];
    if (required.some((field) => data[field] === undefined)) {
      throw badRequest('Dados da reserva incompletos');
    }
  } else if (Object.keys(data).length === 0) {
    throw badRequest('Nenhum dado para atualizar');
  }

  if (data.idQuadra !== undefined) {
    data.idQuadra = parsePositiveId(data.idQuadra);
    if (data.idQuadra === null) throw badRequest('Quadra inválida');
  }

  if (data.data !== undefined) {
    data.data = parseDate(data.data);
    if (data.data === null) throw badRequest('Data inválida');
  }

  if (data.hora !== undefined && parseTime(data.hora) === null) {
    throw badRequest('Horário inválido');
  }

  for (const field of ['duracao', 'qtdParticipantes']) {
    if (data[field] !== undefined) {
      data[field] = parsePositiveInteger(data[field]);
      if (data[field] === null) throw badRequest(`${field} inválido`);
    }
  }

  if (data.descricao !== undefined && data.descricao !== null && typeof data.descricao !== 'string') {
    throw badRequest('Descrição inválida');
  }

  return data;
}

function intervalOverlaps(startA, durationA, startB, durationB) {
  return startA < startB + durationB && startB < startA + durationA;
}

async function ensureNoConflict(data, excludeId) {
  const existing = await prisma.reserva.findMany({
    where: {
      idQuadra: data.idQuadra,
      data: data.data,
      status: 'ATIVA',
      ...(excludeId !== undefined && { id: { not: excludeId } }),
    },
    select: { hora: true, duracao: true },
  });

  const start = parseTime(data.hora);
  if (
    existing.some((reservation) =>
      intervalOverlaps(
        start,
        data.duracao,
        parseTime(reservation.hora),
        reservation.duracao,
      ),
    )
  ) {
    throw conflict('O horário já está reservado');
  }
}

async function ensureCourtAvailable(idQuadra) {
  const court = await prisma.quadra.findUnique({
    where: { id: idQuadra },
    select: { id: true, status: true },
  });
  if (!court) {
    throw notFound('Quadra não encontrada');
  }
  if (court.status !== 'DISPONIVEL') {
    throw conflict('A quadra não está disponível para reservas');
  }
}

function requesterId(requester) {
  const id = parsePositiveId(requester?.id ?? requester?.sub);
  if (id === null) throw badRequest('Usuário inválido');
  return id;
}

async function findReservation(idValue) {
  const id = parsePositiveId(idValue);
  if (id === null) throw badRequest('ID inválido');

  const reservation = await prisma.reserva.findUnique({ where: { id } });
  if (!reservation) throw notFound('Reserva não encontrada');

  return reservation;
}

function ensureCanAccess(reservation, requester) {
  if (requester?.role === 'ALUNO' && reservation.idAluno !== requesterId(requester)) {
    throw forbidden('A reserva pertence a outro aluno');
  }
}

export async function createReservation(student, input) {
  const idAluno = requesterId(student);
  const data = readReservationInput(input);

  await ensureCourtAvailable(data.idQuadra);
  await ensureNoConflict({
    idQuadra: data.idQuadra,
    data: data.data,
    hora: data.hora,
    duracao: data.duracao,
  });

  return prisma.reserva.create({
    data: {
      idAluno,
      ...data,
      status: 'ATIVA',
    },
  });
}

export async function listStudentReservations(student) {
  return prisma.reserva.findMany({
    where: { idAluno: requesterId(student) },
  });
}

export async function listReservations() {
  return prisma.reserva.findMany();
}

export async function getReservationById(id, requester) {
  const reservation = await findReservation(id);
  ensureCanAccess(reservation, requester);
  return reservation;
}

export async function updateReservation(idValue, input) {
  const reservation = await findReservation(idValue);
  const changes = readReservationInput(input, { partial: true });
  const data = { ...reservation, ...changes };

  if (
    changes.idQuadra !== undefined ||
    changes.data !== undefined ||
    changes.hora !== undefined ||
    changes.duracao !== undefined
  ) {
    await ensureCourtAvailable(data.idQuadra);
    await ensureNoConflict(
      {
        idQuadra: data.idQuadra,
        data: data.data,
        hora: data.hora,
        duracao: data.duracao,
      },
      reservation.id,
    );
  }

  const updateData = { ...changes };

  return prisma.reserva.update({
    where: { id: reservation.id },
    data: updateData,
  });
}

export async function cancelReservation(idValue, requester) {
  const reservation = await findReservation(idValue);
  ensureCanAccess(reservation, requester);
  if (reservation.status === 'CANCELADA') {
    throw badRequest('A reserva já está cancelada');
  }

  return prisma.reserva.update({
    where: { id: reservation.id },
    data: { status: 'CANCELADA' },
  });
}
