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
import { createAuthUser, removeAuthUsers } from './helpers/auth.js';

const MARCA = `RT-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const DIA = '2030-02-12';

let admin;
let alunoA;
let alunoB;
let quadra; // DISPONIVEL
let outraQuadra; // DISPONIVEL
let quadraManutencao;
let quadraIndisponivel;

beforeAll(async () => {
  admin = await createAuthUser({ papel: 'ADMIN' });
  alunoA = await createAuthUser({ papel: 'ALUNO' });
  alunoB = await createAuthUser({ papel: 'ALUNO' });

  const criar = (sufixo, status) =>
    prisma.quadra.create({
      data: { nome: `${MARCA} ${sufixo}`, local: 'Ginásio', ...(status && { status }) },
    });

  quadra = await criar('Principal');
  outraQuadra = await criar('Outra');
  quadraManutencao = await criar('Manutencao', 'MANUTENCAO');
  quadraIndisponivel = await criar('Indisponivel', 'INDISPONIVEL');
});

afterEach(async () => {
  await prisma.reserva.deleteMany({ where: { quadra: { nome: { startsWith: MARCA } } } });
});

afterAll(async () => {
  // Reserva aponta para aluno e quadra sem cascata: reservas primeiro.
  await prisma.reserva.deleteMany({ where: { quadra: { nome: { startsWith: MARCA } } } });
  await prisma.quadra.deleteMany({ where: { nome: { startsWith: MARCA } } });
  await removeAuthUsers();
});

// ---------- helpers ----------

/** Reserva tem um campo "data" (a data do jogo): não confundir com um envelope { data }. */
function extrairReserva(body) {
  if (body?.data && typeof body.data === 'object') return body.data;
  return body?.reserva ?? body;
}

function extrairLista(body) {
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  return body?.reservas ?? [];
}

function corpoReserva(overrides = {}) {
  return {
    idQuadra: quadra.id,
    data: DIA,
    hora: '10:00',
    duracao: 60,
    qtdParticipantes: 4,
    descricao: 'Jogo de teste',
    ...overrides,
  };
}


function postReserva(auth, body) {
  const req = request(app).post('/reservas');
  if (auth) req.set(auth);
  return req.send(body);
}

function reservaNoBanco(idAluno, overrides = {}) {
  return prisma.reserva.create({
    data: {
      idAluno,
      idQuadra: quadra.id,
      data: new Date(`${DIA}T00:00:00.000Z`),
      hora: '10:00',
      duracao: 60,
      qtdParticipantes: 4,
      ...overrides,
    },
  });
}

// ---------- POST /reservas ----------

describe('POST /reservas', () => {
  it.each([
    { duracao: true },
    { duracao: [60] },
    { duracao: '1e2' },
  ])('400 para inteiro positivo inválido: %j', async (overrides) => {
    const response = await postReserva(alunoA.auth, corpoReserva(overrides));
    expect(response.status).toBe(400);
  });

  it('retorna 400 quando não há corpo na requisição', async () => {
    const response = await request(app)
      .post('/reservas')
      .set(alunoA.auth);
    expect(response.status).toBe(400);
  });

  it('ALUNO cria reserva (201) com status ATIVA', async () => {
    const response = await postReserva(alunoA.auth, corpoReserva());
    expect(response.status).toBe(201);

    const salva = await prisma.reserva.findFirst({
      where: { idAluno: alunoA.user.id, idQuadra: quadra.id },
    });
    expect(salva).not.toBeNull();
    expect(salva.hora).toBe('10:00');
    expect(salva.duracao).toBe(60);
    expect(salva.qtdParticipantes).toBe(4);
    expect(salva.status).toBe('ATIVA');
  });

  it('usa o aluno do token e ignora um idAluno enviado no corpo', async () => {
    const response = await postReserva(
      alunoA.auth,
      corpoReserva({ idAluno: alunoB.user.id }),
    );
    expect(response.status).toBe(201);

    const doB = await prisma.reserva.findMany({ where: { idAluno: alunoB.user.id } });
    const doA = await prisma.reserva.findMany({ where: { idAluno: alunoA.user.id } });
    expect(doB).toHaveLength(0);
    expect(doA).toHaveLength(1);
  });

  it.each([
    { idQuadra: undefined },
    { idQuadra: 'abc' },
    { data: undefined },
    { data: 'abc' },
    { data: '2030-13-45' },
    { hora: undefined },
    { hora: '8:00' },
    { hora: '25:00' },
    { hora: '10:60' },
    { hora: 'abc' },
    { duracao: 0 },
    { duracao: -30 },
    { duracao: 'abc' },
    { qtdParticipantes: 0 },
    { qtdParticipantes: -1 },
    { qtdParticipantes: 'abc' },
  ])('400 para corpo inválido: %j', async (overrides) => {
    const response = await postReserva(alunoA.auth, corpoReserva(overrides));
    expect(response.status).toBe(400);
  });

  it('404 para quadra inexistente', async () => {
    const response = await postReserva(alunoA.auth, corpoReserva({ idQuadra: 999999999 }));
    expect(response.status).toBe(404);
  });

  it.each([
    ['MANUTENCAO', () => quadraManutencao],
    ['INDISPONIVEL', () => quadraIndisponivel],
  ])('recusa quadra em %s', async (_status, obterQuadra) => {
    const response = await postReserva(
      alunoA.auth,
      corpoReserva({ idQuadra: obterQuadra().id }),
    );
    expect([400, 409]).toContain(response.status);
  });

  describe('conflito de horário', () => {
    it('409 para o mesmo horário na mesma quadra e dia', async () => {
      await reservaNoBanco(alunoB.user.id, { hora: '10:00', duracao: 60 });
      const response = await postReserva(alunoA.auth, corpoReserva({ hora: '10:00' }));
      expect(response.status).toBe(409);
    });

    it('409 para horário que se sobrepõe parcialmente', async () => {
      await reservaNoBanco(alunoB.user.id, { hora: '10:00', duracao: 60 });
      const response = await postReserva(alunoA.auth, corpoReserva({ hora: '10:30' }));
      expect(response.status).toBe(409);
    });

    it('409 quando a nova reserva engloba uma existente', async () => {
      await reservaNoBanco(alunoB.user.id, { hora: '10:30', duracao: 30 });
      const response = await postReserva(
        alunoA.auth,
        corpoReserva({ hora: '10:00', duracao: 120 }),
      );
      expect(response.status).toBe(409);
    });

    it('permite horário colado, que começa quando a outra termina', async () => {
      await reservaNoBanco(alunoB.user.id, { hora: '10:00', duracao: 60 });
      const response = await postReserva(alunoA.auth, corpoReserva({ hora: '11:00' }));
      expect(response.status).toBe(201);
    });

    it('permite o mesmo horário em outra quadra', async () => {
      await reservaNoBanco(alunoB.user.id, { hora: '10:00' });
      const response = await postReserva(
        alunoA.auth,
        corpoReserva({ idQuadra: outraQuadra.id }),
      );
      expect(response.status).toBe(201);
    });

    it('permite o mesmo horário em outro dia', async () => {
      await reservaNoBanco(alunoB.user.id, { hora: '10:00' });
      const response = await postReserva(alunoA.auth, corpoReserva({ data: '2030-02-13' }));
      expect(response.status).toBe(201);
    });

    it('permite reservar o horário de uma reserva CANCELADA', async () => {
      await reservaNoBanco(alunoB.user.id, { hora: '10:00', status: 'CANCELADA' });
      const response = await postReserva(alunoA.auth, corpoReserva({ hora: '10:00' }));
      expect(response.status).toBe(201);
    });
  });

  it('recusa ADMIN (403)', async () => {
    const response = await postReserva(admin.auth, corpoReserva());
    expect(response.status).toBe(403);
  });

  it('recusa sem token (401)', async () => {
    const response = await postReserva(undefined, corpoReserva());
    expect(response.status).toBe(401);
  });

  // Regra ainda não definida pelo grupo.
  it.todo('recusa data no passado');
});

// ---------- GET /reservas/minhas ----------

describe('GET /reservas/minhas', () => {
  it('devolve lista vazia para aluno sem reservas', async () => {
    const response = await request(app).get('/reservas/minhas').set(alunoA.auth);
    expect(response.status).toBe(200);
    expect(extrairLista(response.body)).toHaveLength(0);
  });

  it('devolve as reservas do próprio aluno', async () => {
    const minha = await reservaNoBanco(alunoA.user.id);
    const response = await request(app).get('/reservas/minhas').set(alunoA.auth);

    expect(response.status).toBe(200);
    expect(extrairLista(response.body).map((r) => r.id)).toContain(minha.id);
  });
});

// ---------- GET /reservas (admin) ----------

describe('GET /reservas', () => {
  it('ADMIN lista as reservas de todos os alunos (200)', async () => {
    const deA = await reservaNoBanco(alunoA.user.id, { hora: '08:00' });
    const deB = await reservaNoBanco(alunoB.user.id, { hora: '09:00' });

    const response = await request(app).get('/reservas').set(admin.auth);

    expect(response.status).toBe(200);
    const ids = extrairLista(response.body).map((r) => r.id);
    expect(ids).toContain(deA.id);
    expect(ids).toContain(deB.id);
  });

  it('recusa ALUNO (403)', async () => {
    const response = await request(app).get('/reservas').set(alunoA.auth);
    expect(response.status).toBe(403);
  });
});

// ---------- GET /reservas/:id ----------

describe('GET /reservas/:id', () => {
  it('o dono vê a própria reserva (200)', async () => {
    const reserva = await reservaNoBanco(alunoA.user.id);
    const response = await request(app).get(`/reservas/${reserva.id}`).set(alunoA.auth);

    expect(response.status).toBe(200);
    expect(extrairReserva(response.body).id).toBe(reserva.id);
  });

  it('ADMIN vê qualquer reserva (200)', async () => {
    const reserva = await reservaNoBanco(alunoA.user.id);
    const response = await request(app).get(`/reservas/${reserva.id}`).set(admin.auth);
    expect(response.status).toBe(200);
  });

  it('404 para reserva inexistente', async () => {
    const response = await request(app).get('/reservas/999999999').set(admin.auth);
    expect(response.status).toBe(404);
  });

  it.each(['abc', '0', '-1', '1.5'])('400 para id inválido: %s', async (id) => {
    const response = await request(app).get(`/reservas/${id}`).set(admin.auth);
    expect(response.status).toBe(400);
  });

  it('recusa sem token (401)', async () => {
    const response = await request(app).get('/reservas/1');
    expect(response.status).toBe(401);
  });
});

// ---------- PUT /reservas/:id (admin) ----------

describe('PUT /reservas/:id', () => {
  it('ADMIN atualiza participantes e descrição (200)', async () => {
    const reserva = await reservaNoBanco(alunoA.user.id);

    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ qtdParticipantes: 8, descricao: 'Atualizada pelo admin' });

    expect(response.status).toBe(200);
    const atualizada = await prisma.reserva.findUnique({ where: { id: reserva.id } });
    expect(atualizada.qtdParticipantes).toBe(8);
    expect(atualizada.descricao).toBe('Atualizada pelo admin');
  });

  it('ADMIN muda o horário para um livre (200)', async () => {
    const reserva = await reservaNoBanco(alunoA.user.id, { hora: '10:00' });

    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ hora: '15:00' });

    expect(response.status).toBe(200);
    const atualizada = await prisma.reserva.findUnique({ where: { id: reserva.id } });
    expect(atualizada.hora).toBe('15:00');
  });

  it('409 se a mudança de horário conflitar com outra reserva', async () => {
    await reservaNoBanco(alunoB.user.id, { hora: '14:00' });
    const reserva = await reservaNoBanco(alunoA.user.id, { hora: '10:00' });

    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ hora: '14:00' });

    expect(response.status).toBe(409);
  });

  it('não conflita consigo mesma ao reenviar o mesmo horário (200)', async () => {
    const reserva = await reservaNoBanco(alunoA.user.id, { hora: '10:00' });

    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(admin.auth)
      .send({ hora: '10:00', qtdParticipantes: 6 });

    expect(response.status).toBe(200);
  });

  it.each([{ hora: '25:00' }, { duracao: -1 }, { qtdParticipantes: 0 }])(
    '400 para corpo inválido: %j',
    async (corpo) => {
      const reserva = await reservaNoBanco(alunoA.user.id);
      const response = await request(app)
        .put(`/reservas/${reserva.id}`)
        .set(admin.auth)
        .send(corpo);
      expect(response.status).toBe(400);
    },
  );

  it('404 para reserva inexistente', async () => {
    const response = await request(app)
      .put('/reservas/999999999')
      .set(admin.auth)
      .send({ qtdParticipantes: 5 });
    expect(response.status).toBe(404);
  });

  it('recusa o aluno dono da reserva (403): só admin edita', async () => {
    const reserva = await reservaNoBanco(alunoA.user.id);
    const response = await request(app)
      .put(`/reservas/${reserva.id}`)
      .set(alunoA.auth)
      .send({ qtdParticipantes: 5 });
    expect(response.status).toBe(403);
  });

  it('recusa sem token (401)', async () => {
    const response = await request(app).put('/reservas/1').send({ qtdParticipantes: 5 });
    expect(response.status).toBe(401);
  });
});

// ---------- PATCH /reservas/:id/cancelar ----------

describe('PATCH /reservas/:id/cancelar', () => {
  it('o dono cancela a própria reserva (200) e o registro é mantido como CANCELADA', async () => {
    const reserva = await reservaNoBanco(alunoA.user.id);

    const response = await request(app)
      .patch(`/reservas/${reserva.id}/cancelar`)
      .set(alunoA.auth);

    expect(response.status).toBe(200);
    const cancelada = await prisma.reserva.findUnique({ where: { id: reserva.id } });
    expect(cancelada).not.toBeNull(); // histórico preservado
    expect(cancelada.status).toBe('CANCELADA');
  });

  it('ADMIN cancela a reserva de qualquer aluno (200)', async () => {
    const reserva = await reservaNoBanco(alunoA.user.id);

    const response = await request(app)
      .patch(`/reservas/${reserva.id}/cancelar`)
      .set(admin.auth);

    expect(response.status).toBe(200);
    const cancelada = await prisma.reserva.findUnique({ where: { id: reserva.id } });
    expect(cancelada.status).toBe('CANCELADA');
  });

  it('libera o horário depois de cancelar', async () => {
    const reserva = await reservaNoBanco(alunoA.user.id, { hora: '10:00' });
    await request(app).patch(`/reservas/${reserva.id}/cancelar`).set(alunoA.auth);

    const response = await postReserva(alunoB.auth, corpoReserva({ hora: '10:00' }));
    expect(response.status).toBe(201);
  });

  it('recusa cancelar uma reserva que já está cancelada', async () => {
    const reserva = await reservaNoBanco(alunoA.user.id, { status: 'CANCELADA' });

    const response = await request(app)
      .patch(`/reservas/${reserva.id}/cancelar`)
      .set(alunoA.auth);

    expect([400, 409]).toContain(response.status);
  });

  it('404 para reserva inexistente', async () => {
    const response = await request(app)
      .patch('/reservas/999999999/cancelar')
      .set(admin.auth);
    expect(response.status).toBe(404);
  });

  it.each(['abc', '0', '-1'])('400 para id inválido: %s', async (id) => {
    const response = await request(app).patch(`/reservas/${id}/cancelar`).set(admin.auth);
    expect(response.status).toBe(400);
  });

  it('recusa sem token (401)', async () => {
    const response = await request(app).patch('/reservas/1/cancelar');
    expect(response.status).toBe(401);
  });
});