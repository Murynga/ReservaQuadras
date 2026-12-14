import { Prisma } from '@prisma/client';
import prisma from '../prisma.js';
import {
  ANTECEDENCIA_MAXIMA_RESERVA_DIAS,
  DIAS_UTEIS_RESERVA,
  DURACAO_MAXIMA_RESERVA,
  DURACAO_MINIMA_RESERVA,
  HORA_ABERTURA_RESERVA,
  HORA_FECHAMENTO_RESERVA,
} from '../config/reserva.js';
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
import {
  agoraEmSaoPaulo,
  dataUltrapassaAntecedencia,
  diaDaSemana,
  inicioReservaJaPassou,
  minutosDesdeMeiaNoite,
} from '../utils/reservaDateTime.js';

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

function validarRegrasReserva(data) {
  if (
    data.duracao < DURACAO_MINIMA_RESERVA ||
    data.duracao > DURACAO_MAXIMA_RESERVA
  ) {
    throw badRequest('A duração deve ser entre 30 e 120 minutos');
  }

  const dataCivil = data.data.toISOString().slice(0, 10);
  if (!DIAS_UTEIS_RESERVA.includes(diaDaSemana(dataCivil))) {
    throw badRequest('As reservas são permitidas somente de segunda a sexta-feira');
  }

  const inicio = minutosDesdeMeiaNoite(data.hora);
  const abertura = minutosDesdeMeiaNoite(HORA_ABERTURA_RESERVA);
  const fechamento = minutosDesdeMeiaNoite(HORA_FECHAMENTO_RESERVA);
  if (inicio < abertura || inicio + data.duracao > fechamento) {
    throw badRequest('A reserva deve ocorrer entre 07:00 e 22:00');
  }

  const agora = agoraEmSaoPaulo();
  if (inicioReservaJaPassou(dataCivil, data.hora, agora)) {
    throw badRequest('Não é possível reservar um horário que já passou');
  }
  if (
    dataUltrapassaAntecedencia(
      dataCivil,
      agora,
      ANTECEDENCIA_MAXIMA_RESERVA_DIAS,
    )
  ) {
    throw badRequest('A reserva deve ocorrer em até 30 dias');
  }
}

function intervalOverlaps(startA, durationA, startB, durationB) {
  return startA < startB + durationB && startB < startA + durationA;
}

async function ensureNoConflict(client, data, excludeId) {
  const existing = await client.reserva.findMany({
    where: {
      idQuadra: data.idQuadra,
      data: data.data,
      status: 'ATIVA',
      ...(excludeId !== undefined && { id: { not: excludeId } }),
    },
    select: { hora: true, duracao: true },
  });

  const start = minutosDesdeMeiaNoite(data.hora);
  if (
    existing.some((reservation) =>
      intervalOverlaps(
        start,
        data.duracao,
        minutosDesdeMeiaNoite(reservation.hora),
        reservation.duracao,
      ),
    )
  ) {
    throw conflict('O horário já está reservado');
  }
}

async function ensureCourtAvailable(client, idQuadra) {
  const court = await client.quadra.findUnique({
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
  validarRegrasReserva(data);

  return executarTransacaoSerializavel(async (transaction) => {
    await ensureCourtAvailable(transaction, data.idQuadra);
    await ensureNoConflict(transaction, {
      idQuadra: data.idQuadra,
      data: data.data,
      hora: data.hora,
      duracao: data.duracao,
    });

    return transaction.reserva.create({
      data: {
        idAluno,
        ...data,
        status: 'ATIVA',
      },
    });
  });
}

async function executarTransacaoSerializavel(callback) {
  try {
    return await prisma.$transaction(callback, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (error?.code === 'P2034') {
      throw conflict('O horário já está reservado');
    }
    throw error;
  }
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
  const id = parsePositiveId(idValue);
  if (id === null) throw badRequest('ID inválido');

  return executarTransacaoSerializavel(async (transaction) => {
    const reservation = await transaction.reserva.findUnique({ where: { id } });
    if (!reservation) throw notFound('Reserva não encontrada');
    if (reservation.status === 'CANCELADA') {
      throw conflict('Não é possível editar uma reserva cancelada');
    }
    if (
      inicioReservaJaPassou(
        reservation.data,
        reservation.hora,
        agoraEmSaoPaulo(),
      )
    ) {
      throw conflict('Não é possível editar uma reserva cujo horário já passou');
    }

    const changes = readReservationInput(input, { partial: true });
    const data = { ...reservation, ...changes };
    validarRegrasReserva(data);

    if (
      changes.idQuadra !== undefined ||
      changes.data !== undefined ||
      changes.hora !== undefined ||
      changes.duracao !== undefined
    ) {
      await ensureCourtAvailable(transaction, data.idQuadra);
    }
    await ensureNoConflict(
      transaction,
      {
        idQuadra: data.idQuadra,
        data: data.data,
        hora: data.hora,
        duracao: data.duracao,
      },
      reservation.id,
    );

    return transaction.reserva.update({
      where: { id: reservation.id },
      data: changes,
    });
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
