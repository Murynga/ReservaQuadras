import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import prisma from '../src/prisma.js';
import { createAuthUser, removeAuthUsers } from './helpers/auth.js';

const BASE = ''; // ajuste se o grupo montar as rotas em /api ou /v1
const emailsCriados = [];

let aluno;

beforeAll(async () => {
  aluno = await createAuthUser({ papel: 'ALUNO' });
});

afterEach(async () => {
  await prisma.usuario.deleteMany({
    where: { emailInstitucional: { in: emailsCriados.splice(0) } },
  });
});

afterAll(removeAuthUsers);

function email() {
  return `teste-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`;
}

/** Corpo válido de cadastro; cada teste sobrescreve só o campo que quer quebrar. */
function corpoRegistro(overrides = {}) {
  return {
    nome: 'Aluno Teste',
    emailInstitucional: email(),
    senha: 'senha-forte-123',
    curso: 'Sistemas de Informação',
    numMatricula: `mat-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    ...overrides,
  };
}

async function registrar(overrides = {}) {
  const body = corpoRegistro(overrides);
  emailsCriados.push(body.emailInstitucional);
  return { body, response: await request(app).post(`${BASE}/auth/register`).send(body) };
}
describe('POST /auth/register', () => {
  it('retorna 400 quando não há corpo na requisição', async () => {
    const response = await request(app).post('/auth/register');
    expect(response.status).toBe(400);
  });

  it('cadastra um aluno e não devolve a senha', async () => {
    const { response } = await registrar();
    expect(response.status).toBe(201);
    expect(JSON.stringify(response.body)).not.toContain('senha-forte-123');
  });

  it('guarda só o hash da senha', async () => {
    const { body } = await registrar();
    const salvo = await prisma.usuario.findUnique({
      where: { emailInstitucional: body.emailInstitucional },
    });
    expect(salvo.senha).not.toBe(body.senha);
  });

  it.each([
    { nome: '' },
    { emailInstitucional: 'invalido' },
    { senha: '123' },
    { curso: '' },
    { numMatricula: '' },
  ])('rejeita campo inválido isoladamente: %j', async (overrides) => {
    const { response } = await registrar(overrides);
    expect(response.status).toBe(400);
  });

  it('rejeita e-mail já cadastrado (409)', async () => {
    const primeiro = await registrar();
    const { response } = await registrar({
      emailInstitucional: primeiro.body.emailInstitucional,
    });
    expect(response.status).toBe(409);
  });

  it('rejeita matrícula já cadastrada (409)', async () => {
    const primeiro = await registrar();
    const { response } = await registrar({ numMatricula: primeiro.body.numMatricula });
    expect(response.status).toBe(409);
  });
});

describe('POST /auth/login', () => {
  it('faz login e devolve um token com sub e role', async () => {
    const { body } = await registrar();
    const response = await request(app)
      .post(`${BASE}/auth/login`)
      .send({ emailInstitucional: body.emailInstitucional, senha: body.senha });
    expect(response.status).toBe(200);
    const payload = jwt.decode(response.body.token);
    expect(payload).toMatchObject({ role: 'ALUNO' });
    expect(payload.sub).toBeDefined();
  });

  it('responde igual para senha errada e e-mail inexistente (401)', async () => {
    const { body } = await registrar();
    const senhaErrada = await request(app)
      .post(`${BASE}/auth/login`)
      .send({ emailInstitucional: body.emailInstitucional, senha: 'errada-123456' });
    const inexistente = await request(app)
      .post(`${BASE}/auth/login`)
      .send({ emailInstitucional: email(), senha: 'qualquer-123456' });
    expect(senhaErrada.status).toBe(401);
    expect(inexistente.status).toBe(401);
    expect(senhaErrada.body).toEqual(inexistente.body);
  });

  it('valida o corpo do login (400)', async () => {
    const response = await request(app).post(`${BASE}/auth/login`).send({});
    expect(response.status).toBe(400);
  });
});

describe('GET /auth/me', () => {
  it('devolve o usuário dono do token', async () => {
    const response = await request(app).get(`${BASE}/auth/me`).set(aluno.auth);
    expect(response.status).toBe(200);
  });

  it.each([
    ['sem header', undefined],
    ['sem Bearer', 'abc'],
    ['token lixo', 'Bearer lixo'],
  ])('recusa %s (401)', async (_nome, header) => {
    const req = request(app).get(`${BASE}/auth/me`);
    if (header) req.set('Authorization', header);
    expect((await req).status).toBe(401);
  });

  it('recusa token expirado (401)', async () => {
    const expirado = jwt.sign({ sub: aluno.user.id, role: 'ALUNO' }, process.env.JWT_SECRET, {
      expiresIn: -10,
    });
    const response = await request(app)
      .get(`${BASE}/auth/me`)
      .set('Authorization', `Bearer ${expirado}`);
    expect(response.status).toBe(401);
  });

  it('recusa token assinado com outro segredo (401)', async () => {
    const falso = jwt.sign({ sub: aluno.user.id, role: 'ALUNO' }, 'outro-segredo');
    const response = await request(app)
      .get(`${BASE}/auth/me`)
      .set('Authorization', `Bearer ${falso}`);
    expect(response.status).toBe(401);
  });
});