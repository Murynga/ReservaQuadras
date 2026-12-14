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

/**
 * @typedef {{
 *   idQuadra?: number,
 *   data?: Date,
 *   hora?: string,
 *   duracao?: number,
 *   qtdParticipantes?: number,
 *   descricao?: string | null
 * }} DadosReserva
 * @typedef {DadosReserva & {
 *   idQuadra: number,
 *   data: Date,
 *   hora: string,
 *   duracao: number,
 *   qtdParticipantes: number
 * }} ReservaCompleta
 * @typedef {{ id?: number, sub?: number | string, role?: 'ADMIN' | 'ALUNO' }} Solicitante
 * @typedef {{ idQuadra: number, data: Date, hora: string, duracao: number }} HorarioReserva
 */

/**
 * @param {unknown} input
 * @param {{ partial?: boolean }} [options]
 * @returns {DadosReserva}
 */
function readReservationInput(input, { partial = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw badRequest('Dados da reserva incompletos');
  }

  const body = /** @type {Record<string, unknown>} */ (input);
  /** @type {DadosReserva} */
  const data = {};

  if (!partial) {
    const required = ['idQuadra', 'data', 'hora', 'duracao', 'qtdParticipantes'];
    if (required.some((field) => body[field] === undefined)) {
      throw badRequest('Dados da reserva incompletos');
    }
  } else if (
    !['idQuadra', 'data', 'hora', 'duracao', 'qtdParticipantes', 'descricao']
      .some((field) => body[field] !== undefined)
  ) {
    throw badRequest('Nenhum dado para atualizar');
  }

  if (body.idQuadra !== undefined) {
    const idQuadra = parsePositiveId(body.idQuadra);
    if (idQuadra === null) throw badRequest('Quadra inválida');
    data.idQuadra = idQuadra;
  }

  if (body.data !== undefined) {
    const dataReserva = parseDate(body.data);
    if (dataReserva === null) throw badRequest('Data inválida');
    data.data = dataReserva;
  }

  if (body.hora !== undefined) {
    if (typeof body.hora !== 'string' || parseTime(body.hora) === null) {
      throw badRequest('Horário inválido');
    }
    data.hora = body.hora;
  }

  for (const field of ['duracao', 'qtdParticipantes']) {
    if (body[field] === undefined) continue;
    const valor = parsePositiveInteger(body[field]);
    if (valor === null) throw badRequest(`${field} inválido`);
    if (field === 'duracao') data.duracao = valor;
    else data.qtdParticipantes = valor;
  }

  if (body.descricao !== undefined) {
    if (body.descricao !== null && typeof body.descricao !== 'string') {
      throw badRequest('Descrição inválida');
    }
    data.descricao = body.descricao;
  }

  return data;
}

/**
 * @param {DadosReserva} data
 * @returns {asserts data is ReservaCompleta}
 */
function exigirReservaCompleta(data) {
  if (
    data.idQuadra === undefined ||
    data.data === undefined ||
    data.hora === undefined ||
    data.duracao === undefined ||
    data.qtdParticipantes === undefined
  ) {
    throw badRequest('Dados da reserva incompletos');
  }
}

/**
 * @param {ReservaCompleta} data
 */
function validarRegrasReserva(data) {
  if (
    data.duracao < DURACAO_MINIMA_RESERVA ||
    data.duracao > DURACAO_MAXIMA_RESERVA
  ) {
    throw badRequest('A duração deve ser entre 30 e 120 minutos');
  }

  const dataCivil = data.data.toISOString().slice(0, 10);
  const dia = diaDaSemana(dataCivil);
  if (dia === null || !DIAS_UTEIS_RESERVA.includes(dia)) {
    throw badRequest('As reservas são permitidas somente de segunda a sexta-feira');
  }

  const inicio = minutosDesdeMeiaNoite(data.hora);
  const abertura = minutosDesdeMeiaNoite(HORA_ABERTURA_RESERVA);
  const fechamento = minutosDesdeMeiaNoite(HORA_FECHAMENTO_RESERVA);
  if (
    inicio === null ||
    abertura === null ||
    fechamento === null ||
    inicio < abertura ||
    inicio + data.duracao > fechamento
  ) {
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

/**
 * @param {number} startA
 * @param {number} durationA
 * @param {number} startB
 * @param {number} durationB
 */
function intervalOverlaps(startA, durationA, startB, durationB) {
  return startA < startB + durationB && startB < startA + durationA;
}

/**
 * @param {Prisma.TransactionClient} client
 * @param {HorarioReserva} data
 * @param {number} [excludeId]
 */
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
  if (start === null) throw badRequest('Horário inválido');
  if (
    existing.some((reservation) => {
      const reservationStart = minutosDesdeMeiaNoite(reservation.hora);
      if (reservationStart === null) throw badRequest('Horário inválido');
      return intervalOverlaps(
        start,
        data.duracao,
        reservationStart,
        reservation.duracao,
      );
    })
  ) {
    throw conflict('O horário já está reservado');
  }
}

/**
 * @param {Prisma.TransactionClient} client
 * @param {number} idQuadra
 */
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

/**
 * @param {Solicitante | undefined} requester
 */
function requesterId(requester) {
  const id = parsePositiveId(requester?.id ?? requester?.sub);
  if (id === null) throw badRequest('Usuário inválido');
  return id;
}

/**
 * @param {unknown} idValue
 */
async function findReservation(idValue) {
  const id = parsePositiveId(idValue);
  if (id === null) throw badRequest('ID inválido');

  const reservation = await prisma.reserva.findUnique({ where: { id } });
  if (!reservation) throw notFound('Reserva não encontrada');

  return reservation;
}

/**
 * @param {import('@prisma/client').Reserva} reservation
 * @param {Solicitante | undefined} requester
 */
function ensureCanAccess(reservation, requester) {
  if (requester?.role === 'ALUNO' && reservation.idAluno !== requesterId(requester)) {
    throw forbidden('A reserva pertence a outro aluno');
  }
}

/**
 * @param {Solicitante} student
 * @param {unknown} input
 */
export async function createReservation(student, input) {
  const idAluno = requesterId(student);
  const data = readReservationInput(input);
  exigirReservaCompleta(data);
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

/**
 * @template T
 * @param {(transaction: Prisma.TransactionClient) => Promise<T>} callback
 * @returns {Promise<T>}
 */
async function executarTransacaoSerializavel(callback) {
  try {
    return await prisma.$transaction(callback, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (
      error !== null &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 'P2034'
    ) {
      throw conflict('O horário já está reservado');
    }
    throw error;
  }
}

/**
 * @param {Solicitante} student
 */
export async function listStudentReservations(student) {
  return prisma.reserva.findMany({
    where: { idAluno: requesterId(student) },
  });
}

/** @returns {Promise<import('@prisma/client').Reserva[]>} */
export async function listReservations() {
  return prisma.reserva.findMany();
}

/**
 * @param {unknown} id
 * @param {Solicitante | undefined} requester
 */
export async function getReservationById(id, requester) {
  const reservation = await findReservation(id);
  ensureCanAccess(reservation, requester);
  return reservation;
}

/**
 * @param {unknown} idValue
 * @param {unknown} input
 */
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
    exigirReservaCompleta(data);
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

/**
 * @param {unknown} idValue
 * @param {Solicitante | undefined} requester
 */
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
