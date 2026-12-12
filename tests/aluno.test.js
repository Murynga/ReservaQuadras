import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/prisma.js';
import { createAuthUser, removeAuthUsers } from './helpers/auth.js';

let admin;
let alunoA;
let alunoB;
let quadra;
const emailsCriados = [];

beforeAll(async () => {
  admin = await createAuthUser({ papel: 'ADMIN' });
  alunoA = await createAuthUser({ papel: 'ALUNO' });
  alunoB = await createAuthUser({ papel: 'ALUNO' });
  quadra = await prisma.quadra.create({
    data: { nome: 'Quadra Teste Aluno', local: 'Ginásio' },
  });
});

afterEach(async () => {
  await prisma.usuario.deleteMany({
    where: { emailInstitucional: { in: emailsCriados.splice(0) } },
  });
});

afterAll(async () => {
  // Reserva referencia aluno e quadra sem cascata: apagar nesta ordem.
  await prisma.reserva.deleteMany({ where: { idQuadra: quadra.id } });
  await prisma.quadra.delete({ where: { id: quadra.id } });
  await removeAuthUsers();
});

function extrairLista(body) {
  if (Array.isArray(body)) return body;
  return body.data ?? body.reservas ?? [];
}

function criarReservaNoBanco(idAluno, hora) {
  return prisma.reserva.create({
    data: {
      idAluno,
      idQuadra: quadra.id,
      data: new Date('2030-01-15'),
      hora,
      duracao: 60,
      qtdParticipantes: 4,
    },
  });
}

describe('cadastro de aluno (POST /auth/register)', () => {
  it('cria o usuário com role ALUNO e o registro em alunos', async () => {
    const sufixo = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const body = {
      nome: 'Aluno Novo',
      emailInstitucional: `aluno-${sufixo}@example.com`,
      senha: 'senha-forte-123',
      curso: 'Sistemas de Informação',
      numMatricula: `mat-${sufixo}`,
    };
    emailsCriados.push(body.emailInstitucional);

    const response = await request(app).post('/auth/register').send(body);
    expect(response.status).toBe(201);

    const salvo = await prisma.usuario.findUnique({
      where: { emailInstitucional: body.emailInstitucional },
      include: { aluno: true },
    });
    expect(salvo.role).toBe('ALUNO');
    expect(salvo.aluno.curso).toBe(body.curso);
    expect(salvo.aluno.numMatricula).toBe(body.numMatricula);
    expect(salvo.aluno.usuarioId).toBe(salvo.id);
  });
});

describe('regras do banco para Aluno', () => {
  it('não permite duas matrículas iguais', async () => {
    const existente = await prisma.aluno.findUnique({
      where: { usuarioId: alunoA.user.id },
    });
    const outro = await createAuthUser({ papel: 'ADMIN' });

    await expect(
      prisma.aluno.create({
        data: {
          usuarioId: outro.user.id,
          curso: 'Qualquer',
          numMatricula: existente.numMatricula,
        },
      }),
    ).rejects.toThrow();
  });

  it('apagar o usuário apaga o aluno junto (cascata)', async () => {
    const temporario = await createAuthUser({ papel: 'ALUNO' });
    await prisma.usuario.delete({ where: { id: temporario.user.id } });

    const aluno = await prisma.aluno.findUnique({
      where: { usuarioId: temporario.user.id },
    });
    expect(aluno).toBeNull();
  });
});

const rotasDeAluno = [
  ['post', '/reservas'],
  ['get', '/reservas/minhas'],
];

describe.each(rotasDeAluno)('rota exclusiva de aluno: %s %s', (metodo, caminho) => {
  it('sem token responde 401', async () => {
    const response = await request(app)[metodo](caminho);
    expect(response.status).toBe(401);
  });

  it('ADMIN responde 403', async () => {
    const response = await request(app)[metodo](caminho).set(admin.auth);
    expect(response.status).toBe(403);
  });

  it('ALUNO passa pela proteção (nem 401 nem 403)', async () => {
    const response = await request(app)[metodo](caminho).set(alunoA.auth);
    expect([401, 403]).not.toContain(response.status);
  });
});

describe('isolamento entre alunos', () => {
  it('GET /reservas/minhas devolve só as reservas do próprio aluno', async () => {
    const minha = await criarReservaNoBanco(alunoA.user.id, '08:00');
    const dele = await criarReservaNoBanco(alunoB.user.id, '09:00');

    const response = await request(app).get('/reservas/minhas').set(alunoA.auth);

    expect(response.status).toBe(200);
    const ids = extrairLista(response.body).map((r) => r.id);
    expect(ids).toContain(minha.id);
    expect(ids).not.toContain(dele.id);
  });

  it('aluno não vê reserva de outro aluno (403)', async () => {
    const alheia = await criarReservaNoBanco(alunoB.user.id, '10:00');
    const response = await request(app)
      .get(`/reservas/${alheia.id}`)
      .set(alunoA.auth);
    expect(response.status).toBe(403);
  });

  it('aluno não cancela reserva de outro aluno (403)', async () => {
    const alheia = await criarReservaNoBanco(alunoB.user.id, '11:00');
    const response = await request(app)
      .patch(`/reservas/${alheia.id}/cancelar`)
      .set(alunoA.auth);
    expect(response.status).toBe(403);

    const continua = await prisma.reserva.findUnique({ where: { id: alheia.id } });
    expect(continua.status).toBe('ATIVA');
  });
});