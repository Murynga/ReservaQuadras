import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/prisma.js';
import { createAuthUser, removeAuthUsers } from './helpers/auth.js';

const emailsCriados = [];
let admin;
let aluno;

beforeAll(async () => {
  admin = await createAuthUser({ papel: 'ADMIN' });
  aluno = await createAuthUser({ papel: 'ALUNO' });
});

afterEach(async () => {
  await prisma.usuario.deleteMany({
    where: { emailInstitucional: { in: emailsCriados.splice(0) } },
  });
});

afterAll(removeAuthUsers);

function corpoAdmin(overrides = {}) {
  return {
    nome: 'Admin Teste',
    emailInstitucional: `admin-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`,
    senha: 'senha-forte-123',
    ...overrides,
  };
}

async function criarAdmin(auth, overrides = {}) {
  const body = corpoAdmin(overrides);
  emailsCriados.push(body.emailInstitucional);
  const req = request(app).post('/usuarios/admins');
  if (auth) req.set(auth);
  return { body, response: await req.send(body) };
}

describe('POST /usuarios/admins', () => {
  it('retorna 400 quando não há corpo na requisição', async () => {
    const response = await request(app)
      .post('/usuarios/admins')
      .set(admin.auth);
    expect(response.status).toBe(400);
  });

  it('ADMIN cadastra outro admin (201) sem expor a senha', async () => {
    const { response } = await criarAdmin(admin.auth);
    expect(response.status).toBe(201);
    expect(JSON.stringify(response.body)).not.toContain('senha-forte-123');
  });

  it('grava o usuário com role ADMIN e o registro na tabela admins', async () => {
    const { body } = await criarAdmin(admin.auth);
    const salvo = await prisma.usuario.findUnique({
      where: { emailInstitucional: body.emailInstitucional },
      include: { admin: true },
    });
    expect(salvo.role).toBe('ADMIN');
    expect(salvo.admin).not.toBeNull();
  });

  it('guarda só o hash da senha', async () => {
    const { body } = await criarAdmin(admin.auth);
    const salvo = await prisma.usuario.findUnique({
      where: { emailInstitucional: body.emailInstitucional },
    });
    expect(salvo.senha).not.toBe(body.senha);
  });

  it.each([
    { nome: '' },
    { emailInstitucional: 'invalido' },
    { senha: '123' },
  ])('rejeita campo inválido isoladamente (400): %j', async (overrides) => {
    const { response } = await criarAdmin(admin.auth, overrides);
    expect(response.status).toBe(400);
  });

  it('rejeita e-mail já cadastrado (409)', async () => {
    const primeiro = await criarAdmin(admin.auth);
    const { response } = await criarAdmin(admin.auth, {
      emailInstitucional: primeiro.body.emailInstitucional,
    });
    expect(response.status).toBe(409);
  });

  it('recusa ALUNO (403)', async () => {
    const { response } = await criarAdmin(aluno.auth);
    expect(response.status).toBe(403);
  });

  it('recusa sem token (401)', async () => {
    const { response } = await criarAdmin(undefined);
    expect(response.status).toBe(401);
  });
});

describe('GET /usuarios (admin)', () => {
  it('ADMIN lista usuários (200) sem expor senha nem hash', async () => {
    const response = await request(app).get('/usuarios').set(admin.auth);
    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).not.toContain('"senha"');
  });
});

describe('PUT /usuarios/:id (admin)', () => {
    it('atualiza campos permitidos e guarda nova senha com hash', async () => {
      const criado = await criarAdmin(admin.auth);
      const novoNome = 'Administrador Atualizado';
      const novaSenha = 'nova-senha-forte';

      const response = await request(app)
        .put(`/usuarios/${(await prisma.usuario.findUnique({
          where: { emailInstitucional: criado.body.emailInstitucional },
        })).id}`)
        .set(admin.auth)
        .send({ nome: novoNome, senha: novaSenha });

      expect(response.status).toBe(200);
      const salvo = await prisma.usuario.findUnique({
        where: { emailInstitucional: criado.body.emailInstitucional },
      });
      expect(salvo.nome).toBe(novoNome);
      expect(salvo.senha).not.toBe(novaSenha);
    });

    it.each([
      { role: 'ALUNO' },
      { campoDesconhecido: 'valor' },
    ])('rejeita role ou campo desconhecido (400): %j', async (overrides) => {
      const criado = await criarAdmin(admin.auth);
      const usuario = await prisma.usuario.findUnique({
        where: { emailInstitucional: criado.body.emailInstitucional },
      });
      const response = await request(app)
        .put(`/usuarios/${usuario.id}`)
        .set(admin.auth)
        .send(overrides);
      expect(response.status).toBe(400);
    });

    it('rejeita { nome, role } como tentativa de alterar o role (400)', async () => {
      const criado = await criarAdmin(admin.auth);
      const usuario = await prisma.usuario.findUnique({
        where: { emailInstitucional: criado.body.emailInstitucional },
      });
      const response = await request(app)
        .put(`/usuarios/${usuario.id}`)
        .set(admin.auth)
        .send({ nome: 'Nome Atualizado', role: 'ALUNO' });

      expect(response.status).toBe(400);
    });

    it.each([
      { nome: '' },
      { emailInstitucional: 'email-invalido' },
      { senha: '123' },
    ])('rejeita campo permitido inválido (400): %j', async (overrides) => {
      const criado = await criarAdmin(admin.auth);
      const usuario = await prisma.usuario.findUnique({
        where: { emailInstitucional: criado.body.emailInstitucional },
      });
      const response = await request(app)
        .put(`/usuarios/${usuario.id}`)
        .set(admin.auth)
        .send(overrides);
      expect(response.status).toBe(400);
    });

    it('retorna 404 ao atualizar usuário que não é ADMIN', async () => {
      const response = await request(app)
        .put(`/usuarios/${aluno.user.id}`)
        .set(admin.auth)
        .send({ nome: 'Aluno Atualizado' });
      expect(response.status).toBe(404);
    });

    it('retorna 409 ao atualizar e-mail duplicado', async () => {
      const criado = await criarAdmin(admin.auth);
      const usuario = await prisma.usuario.findUnique({
        where: { emailInstitucional: criado.body.emailInstitucional },
      });
      const response = await request(app)
        .put(`/usuarios/${usuario.id}`)
        .set(admin.auth)
        .send({ emailInstitucional: admin.user.emailInstitucional });
      expect(response.status).toBe(409);
    });

    it.each(['abc', '0', '-1', '1.5'])('retorna 400 para ID inválido: %s', async (id) => {
      const response = await request(app)
        .put(`/usuarios/${id}`)
        .set(admin.auth)
        .send({ nome: 'Nome' });
      expect(response.status).toBe(400);
    });
});

describe('DELETE /usuarios/:id (admin)', () => {
    it('remove um usuário ADMIN', async () => {
      const criado = await criarAdmin(admin.auth);
      const usuario = await prisma.usuario.findUnique({
        where: { emailInstitucional: criado.body.emailInstitucional },
      });
      const response = await request(app)
        .delete(`/usuarios/${usuario.id}`)
        .set(admin.auth);
      expect(response.status).toBe(200);
      expect(await prisma.usuario.findUnique({ where: { id: usuario.id } })).toBeNull();
    });

    it('retorna 404 ao apagar usuário que não é ADMIN', async () => {
      const response = await request(app)
        .delete(`/usuarios/${aluno.user.id}`)
        .set(admin.auth);
      expect(response.status).toBe(404);
    });

    it('retorna 409 ao tentar apagar a própria conta', async () => {
      const response = await request(app)
        .delete(`/usuarios/${admin.user.id}`)
        .set(admin.auth);
      expect(response.status).toBe(409);
    });

    it.each(['abc', '0', '-1', '1.5'])('retorna 400 para ID inválido: %s', async (id) => {
      const response = await request(app)
        .delete(`/usuarios/${id}`)
        .set(admin.auth);
      expect(response.status).toBe(400);
  });
});

// Rotas que só o admin pode usar: [método, caminho]
const rotasDeAdmin = [
  ['get', '/usuarios'],
  ['get', '/usuarios/999999'],
  ['post', '/usuarios/admins'],
  ['post', '/quadras'],
  ['put', '/quadras/999999'],
  ['delete', '/quadras/999999'],
  ['get', '/reservas'],
  ['put', '/reservas/999999'],
];

describe.each(rotasDeAdmin)('proteção por papel: %s %s', (metodo, caminho) => {
  it('sem token responde 401', async () => {
    const response = await request(app)[metodo](caminho);
    expect(response.status).toBe(401);
  });

  it('ALUNO responde 403', async () => {
    const response = await request(app)[metodo](caminho).set(aluno.auth);
    expect(response.status).toBe(403);
  });

  it('ADMIN passa pela proteção (nem 401 nem 403)', async () => {
    const response = await request(app)[metodo](caminho).set(admin.auth);
    expect([401, 403]).not.toContain(response.status);
  });
});