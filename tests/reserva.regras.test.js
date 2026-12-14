import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/utils/reservaDateTime.js', async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    agoraEmSaoPaulo: () => ({
      data: '2030-02-05',
      minutosDesdeMeiaNoite: 12 * 60,
      segundos: 0,
      milissegundos: 0,
    }),
  };
});

import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/prisma.js';
import { adicionarDiasCivis } from '../src/utils/reservaDateTime.js';
import { createAuthUser, removeAuthUsers } from './helpers/auth.js';

const MARCA = `RR-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const DATA_BASE = '2030-02-05';

let admin;
let aluno;
let quadra;
let outraQuadra;

beforeAll(async () => {
  admin = await createAuthUser({ papel: 'ADMIN' });
  aluno = await createAuthUser({ papel: 'ALUNO' });
  quadra = await prisma.quadra.create({
    data: { nome: `${MARCA} Principal`, local: 'Ginásio' },
  });
  outraQuadra = await prisma.quadra.create({
    data: { nome: `${MARCA} Outra`, local: 'Ginásio' },
  });
});

afterEach(async () => {
  await prisma.reserva.deleteMany({
    where: { quadra: { nome: { startsWith: MARCA } } },
  });
});

afterAll(async () => {
  await prisma.reserva.deleteMany({
    where: { quadra: { nome: { startsWith: MARCA } } },
  });
  await prisma.quadra.deleteMany({ where: { nome: { startsWith: MARCA } } });
  await removeAuthUsers();
});

function corpoReserva(overrides = {}) {
  return {
    idQuadra: quadra.id,
    data: adicionarDiasCivis(DATA_BASE, 1),
    hora: '10:00',
    duracao: 60,
    qtdParticipantes: 4,
    ...overrides,
  };
}

function postReserva(body) {
  return request(app).post('/reservas').set(aluno.auth).send(body);
}

function reservaNoBanco(idAluno, overrides = {}) {
  return prisma.reserva.create({
    data: {
      idAluno,
      idQuadra: quadra.id,
      data: new Date(`${adicionarDiasCivis(DATA_BASE, 1)}T00:00:00.000Z`),
      hora: '10:00',
      duracao: 60,
      qtdParticipantes: 4,
      ...overrides,
    },
  });
}

describe('regras de criação de reserva', () => {
  it.each([
    ['abaixo do mínimo', 29, 400],
    ['mínimo permitido', 30, 201],
    ['máximo permitido', 120, 201],
    ['acima do máximo', 121, 400],
  ])('duração %s: %i minutos', async (_caso, duracao, status) => {
    const response = await postReserva(corpoReserva({ duracao }));
    expect(response.status).toBe(status);
  });

  it('mantém a validação positiva sem criar teto de participantes', async () => {
    const response = await postReserva(corpoReserva({ qtdParticipantes: 31 }));
    expect(response.status).toBe(201);
  });

  it.each([
    ['sábado', adicionarDiasCivis(DATA_BASE, 4)],
    ['domingo', adicionarDiasCivis(DATA_BASE, 5)],
  ])('rejeita reservas no %s', async (_dia, data) => {
    const response = await postReserva(corpoReserva({ data }));
    expect(response.status).toBe(400);
  });

  it.each([
    ['antes da abertura', '06:59', 30, 400],
    ['no início do expediente', '07:00', 30, 201],
    ['término às 22:00', '20:00', 120, 201],
    ['término às 22:01', '21:31', 30, 400],
  ])('valida o horário %s', async (_caso, hora, duracao, status) => {
    const response = await postReserva(corpoReserva({ hora, duracao }));
    expect(response.status).toBe(status);
  });

  it('rejeita um início que já passou, mesmo que seja no dia atual', async () => {
    const response = await postReserva(
      corpoReserva({ data: DATA_BASE, hora: '11:59' }),
    );
    expect(response.status).toBe(400);
  });

  it('aceita a data limite de hoje mais 30 dias corridos', async () => {
    const response = await postReserva(
      corpoReserva({ data: adicionarDiasCivis(DATA_BASE, 30) }),
    );
    expect(response.status).toBe(201);
  });

  it('rejeita a data de hoje mais 31 dias corridos', async () => {
    const response = await postReserva(
      corpoReserva({ data: adicionarDiasCivis(DATA_BASE, 31) }),
    );
    expect(response.status).toBe(400);
  });
});

describe('conflitos de horário', () => {
  it.each([
    [
      'sobreposição parcial',
      { hora: '10:00', duracao: 60 },
      { hora: '10:30', duracao: 30 },
    ],
    [
      'sobreposição total',
      { hora: '10:00', duracao: 60 },
      { hora: '10:00', duracao: 60 },
    ],
    [
      'nova reserva contém a existente',
      { hora: '10:30', duracao: 30 },
      { hora: '10:00', duracao: 120 },
    ],
    [
      'nova reserva contida na existente',
      { hora: '10:00', duracao: 120 },
      { hora: '10:30', duracao: 30 },
    ],
  ])('409 para %s', async (_caso, existente, nova) => {
    await reservaNoBanco(aluno.user.id, existente);
    const response = await postReserva(corpoReserva(nova));
    expect(response.status).toBe(409);
  });

  it('permite reservas encostadas', async () => {
    await reservaNoBanco(aluno.user.id, { hora: '10:00', duracao: 60 });
    const response = await postReserva(
      corpoReserva({ hora: '11:00', duracao: 30 }),
    );
    expect(response.status).toBe(201);
  });

  it('reserva CANCELADA libera o horário', async () => {
    await reservaNoBanco(aluno.user.id, {
      hora: '10:00',
      status: 'CANCELADA',
    });
    const response = await postReserva(corpoReserva({ hora: '10:00' }));
    expect(response.status).toBe(201);
  });

  it('não há conflito entre quadras diferentes', async () => {
    await reservaNoBanco(aluno.user.id, { hora: '10:00' });
    const response = await postReserva(
      corpoReserva({ idQuadra: outraQuadra.id }),
    );
    expect(response.status).toBe(201);
  });
});

describe('regras de edição de reserva', () => {
  it('responde 409 ao editar uma reserva CANCELADA', async () => {
    const reserva = await reservaNoBanco(aluno.user.id, {
      status: 'CANCELADA',
    });
    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ descricao: 'Edição' });
    expect(response.status).toBe(409);
  });

  it('responde 409 ao editar uma reserva cujo início já passou', async () => {
    const reserva = await reservaNoBanco(aluno.user.id, {
      data: new Date('2030-02-04T00:00:00.000Z'),
    });
    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ descricao: 'Edição' });
    expect(response.status).toBe(409);
  });

  it('não conflita com a própria reserva ao editar outros campos', async () => {
    const reserva = await reservaNoBanco(aluno.user.id);
    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ descricao: 'Atualizada' });
    expect(response.status).toBe(200);
  });

  it('responde 409 quando a edição conflita com outra reserva', async () => {
    await reservaNoBanco(aluno.user.id, { hora: '10:00' });
    const reserva = await reservaNoBanco(aluno.user.id, { hora: '13:00' });
    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ hora: '10:30' });
    expect(response.status).toBe(409);
  });

  it('rejeita duração editada para 29 minutos e preserva a reserva original', async () => {
    const reserva = await reservaNoBanco(aluno.user.id);
    const original = await prisma.reserva.findUnique({
      where: { id: reserva.id },
    });

    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ duracao: 29 });

    expect(response.status).toBe(400);
    const atual = await prisma.reserva.findUnique({
      where: { id: reserva.id },
    });
    expect(atual).toMatchObject({
      data: original.data,
      hora: original.hora,
      duracao: original.duracao,
    });
  });

  it('rejeita duração editada para 121 minutos', async () => {
    const reserva = await reservaNoBanco(aluno.user.id);
    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ duracao: 121 });
    expect(response.status).toBe(400);
  });

  it('rejeita data editada para sábado', async () => {
    const reserva = await reservaNoBanco(aluno.user.id);
    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ data: adicionarDiasCivis(DATA_BASE, 4) });
    expect(response.status).toBe(400);
  });

  it('rejeita hora editada para 06:59', async () => {
    const reserva = await reservaNoBanco(aluno.user.id);
    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ hora: '06:59' });
    expect(response.status).toBe(400);
  });

  it('rejeita hora editada para 21:30 com duração de 60 minutos', async () => {
    const reserva = await reservaNoBanco(aluno.user.id);
    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ hora: '21:30', duracao: 60 });
    expect(response.status).toBe(400);
  });

  it('rejeita data editada para o passado', async () => {
    const reserva = await reservaNoBanco(aluno.user.id);
    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ data: adicionarDiasCivis(DATA_BASE, -1) });
    expect(response.status).toBe(400);
  });

  it('rejeita data editada para hoje mais 31 dias', async () => {
    const reserva = await reservaNoBanco(aluno.user.id);
    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ data: adicionarDiasCivis(DATA_BASE, 31) });
    expect(response.status).toBe(400);
  });
});
