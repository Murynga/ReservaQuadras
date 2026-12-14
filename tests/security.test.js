import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import prisma from '../src/prisma.js';
import { createAuthUser, removeAuthUsers } from './helpers/auth.js';

const MARCA = `SEC-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const reservationIds = [];

let admin;
let aluno;
let outroAluno;
let quadra;

beforeAll(async () => {
  admin = await createAuthUser({ papel: 'ADMIN' });
  aluno = await createAuthUser({ papel: 'ALUNO' });
  outroAluno = await createAuthUser({ papel: 'ALUNO' });
  quadra = await prisma.quadra.create({
    data: { nome: `${MARCA} Quadra`, local: 'Ginásio' },
  });
});

afterAll(async () => {
  await prisma.reserva.deleteMany({
    where: { id: { in: reservationIds } },
  });
  if (quadra) {
    await prisma.quadra.deleteMany({ where: { id: quadra.id } });
  }
  await removeAuthUsers();
});

function expectErro(response, status) {
  expect(response.status).toBe(status);
  expect(response.body).toMatchObject({
    success: false,
    message: expect.any(String),
  });
}

function assinarToken(payload, options = {}) {
  return jwt.sign(payload, process.env.JWT_SECRET, options);
}

describe('Headers de segurança', () => {
  it('aplica headers do Helmet à resposta e não expõe Express', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['content-security-policy']).toContain(
      "default-src 'self'",
    );
    expect(response.headers).not.toHaveProperty('x-powered-by');
  });
});

describe('CORS', () => {
  it('libera a origem configurada para o frontend', async () => {
    const response = await request(app)
      .get('/health')
      .set('Origin', 'http://localhost:5173');

    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    expect(response.headers['access-control-expose-headers']).toContain(
      'Deprecation',
    );
    expect(response.headers['access-control-expose-headers']).toContain('Link');
    expect(response.headers.vary).toContain('Origin');
  });

  it('não autoriza origem que não está na lista permitida', async () => {
    const response = await request(app)
      .get('/health')
      .set('Origin', 'https://origem-nao-autorizada.example');

    expect(response.status).toBe(200);
    expect(response.headers).not.toHaveProperty(
      'access-control-allow-origin',
    );
  });

  it('responde ao preflight permitindo Authorization e os métodos da API', async () => {
    const response = await request(app)
      .options('/reservas')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    expect(response.headers['access-control-allow-headers']).toContain(
      'Authorization',
    );
    expect(response.headers['access-control-allow-headers']).toContain(
      'Content-Type',
    );
    expect(response.headers['access-control-allow-methods']).toContain('POST');
    expect(response.headers['access-control-max-age']).toBe('600');
  });
});

describe('Autenticação JWT', () => {
  it('exige autenticação em /auth/me', async () => {
    const response = await request(app).get('/auth/me');

    expectErro(response, 401);
  });

  it('retorna os dados do usuário autenticado sem expor senha ou hash', async () => {
    const response = await request(app).get('/auth/me').set(admin.auth);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      id: admin.user.id,
      emailInstitucional: admin.user.emailInstitucional,
      role: 'ADMIN',
    });
    expect(JSON.stringify(response.body)).not.toContain('senha');
  });

  it.each([
    ['esquema ausente', () => 'token-invalido'],
    ['token malformado', () => 'Bearer nao-e-um-jwt'],
    [
      'assinatura de outro segredo',
      () =>
        `Bearer ${jwt.sign(
          { sub: String(admin.user.id), role: 'ADMIN' },
          'segredo-diferente-do-segredo-de-teste',
        )}`,
    ],
    [
      'token expirado',
      () =>
        `Bearer ${assinarToken(
          { sub: String(admin.user.id), role: 'ADMIN' },
          { expiresIn: -10 },
        )}`,
    ],
    [
      'papel não permitido',
      () =>
        `Bearer ${assinarToken({
          sub: String(admin.user.id),
          role: 'SUPERADMIN',
        })}`,
    ],
  ])('rejeita %s', async (_cenario, authorization) => {
    const response = await request(app)
      .get('/auth/me')
      .set('Authorization', authorization());

    expectErro(response, 401);
  });
});

describe('Autorização por papel', () => {
  it.each(['/usuarios', '/alunos'])(
    'protege a listagem administrativa %s contra acesso anônimo',
    async (path) => {
      expectErro(await request(app).get(path), 401);
    },
  );

  it.each(['/usuarios', '/alunos'])(
    'impede ALUNO de acessar a listagem administrativa %s',
    async (path) => {
      expectErro(await request(app).get(path).set(aluno.auth), 403);
    },
  );

  it('permite ADMIN listar usuários sem incluir hashes de senha', async () => {
    const response = await request(app).get('/usuarios').set(admin.auth);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
    for (const usuario of response.body.data) {
      expect(usuario).not.toHaveProperty('senha');
    }
  });

  it('exige autenticação para consultar quadras', async () => {
    expectErro(await request(app).get('/quadras'), 401);
  });

  it('impede ALUNO de criar quadra', async () => {
    const response = await request(app)
      .post('/quadras')
      .set(aluno.auth)
      .send({});

    expectErro(response, 403);
  });

  it('permite ALUNO consultar quadras', async () => {
    const response = await request(app).get('/quadras').set(aluno.auth);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  it('reserva listagem geral e edição de reservas ao ADMIN', async () => {
    expectErro(await request(app).get('/reservas').set(aluno.auth), 403);
    expectErro(
      await request(app)
        .put('/reservas/1')
        .set(aluno.auth)
        .send({ descricao: 'Tentativa não autorizada' }),
      403,
    );
  });

  it('reserva criação e listagem das próprias reservas ao ALUNO', async () => {
    expectErro(
      await request(app)
        .post('/reservas')
        .set(admin.auth)
        .send({}),
      403,
    );
    expectErro(await request(app).get('/reservas/minhas').set(admin.auth), 403);
  });
});

describe('Isolamento de reservas entre alunos', () => {
  it('impede que um aluno consulte ou cancele a reserva de outro', async () => {
    const reserva = await prisma.reserva.create({
      data: {
        idAluno: aluno.user.id,
        idQuadra: quadra.id,
        data: new Date('2030-02-06T00:00:00.000Z'),
        hora: '10:00',
        duracao: 60,
        qtdParticipantes: 4,
      },
    });
    reservationIds.push(reserva.id);

    const consultaDoDono = await request(app)
      .get(`/reservas/${reserva.id}`)
      .set(aluno.auth);
    expect(consultaDoDono.status).toBe(200);

    expectErro(
      await request(app)
        .get(`/reservas/${reserva.id}`)
        .set(outroAluno.auth),
      403,
    );
    expectErro(
      await request(app)
        .patch(`/reservas/${reserva.id}/cancelar`)
        .set(outroAluno.auth),
      403,
    );

    const preservada = await prisma.reserva.findUnique({
      where: { id: reserva.id },
    });
    expect(preservada.status).toBe('ATIVA');
  });
});

describe('Validação de upload de quadra', () => {
  it('rejeita conteúdo que não corresponde ao MIME declarado', async () => {
    const response = await request(app)
      .post('/quadras')
      .set(admin.auth)
      .field('nome', `${MARCA} Upload inválido`)
      .field('local', 'Ginásio')
      .attach('foto', Buffer.from('não é uma imagem PNG'), {
        filename: 'foto.png',
        contentType: 'image/png',
      });

    expectErro(response, 400);
    expect(response.body.message).toContain('conteúdo do arquivo');
  });
});

describe.todo('CORS — ampliar os cenários de teste da política configurada');
describe.todo('Swagger — documentação ainda não integrada à aplicação');
