import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { createAuthUser, removeAuthUsers } from './helpers/auth.js';

let admin;
let aluno;

beforeAll(async () => {
  admin = await createAuthUser({ papel: 'ADMIN' });
  aluno = await createAuthUser({ papel: 'ALUNO' });
});

afterAll(removeAuthUsers);

/** Aceita resposta como array puro ou embrulhada em { data } / { usuarios }. */
function extrairLista(body) {
  if (Array.isArray(body)) return body;
  return body.data ?? body.usuarios ?? [];
}

/** Aceita usuário puro ou embrulhado em { data } / { usuario }. */
function extrairUsuario(body) {
  return body.data ?? body.usuario ?? body;
}

describe('GET /usuarios', () => {
  it('ADMIN lista usuários (200) e encontra os que existem', async () => {
    const response = await request(app).get('/usuarios').set(admin.auth);

    expect(response.status).toBe(200);
    const ids = extrairLista(response.body).map((u) => u.id);
    expect(ids).toContain(admin.user.id);
    expect(ids).toContain(aluno.user.id);
  });

  it('não expõe senha nem hash', async () => {
    const response = await request(app).get('/usuarios').set(admin.auth);

    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).not.toContain('"senha"');
  });

  it('recusa ALUNO (403)', async () => {
    const response = await request(app).get('/usuarios').set(aluno.auth);
    expect(response.status).toBe(403);
  });

  it('recusa sem token (401)', async () => {
    const response = await request(app).get('/usuarios');
    expect(response.status).toBe(401);
  });
});

describe('GET /usuarios/:id', () => {
  it('ADMIN busca um usuário existente (200)', async () => {
    const response = await request(app)
      .get(`/usuarios/${aluno.user.id}`)
      .set(admin.auth);

    expect(response.status).toBe(200);
    const usuario = extrairUsuario(response.body);
    expect(usuario.id).toBe(aluno.user.id);
    expect(usuario.emailInstitucional).toBe(aluno.user.emailInstitucional);
  });

  it('não expõe senha nem hash', async () => {
    const response = await request(app)
      .get(`/usuarios/${aluno.user.id}`)
      .set(admin.auth);

    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).not.toContain('"senha"');
  });

  it('404 para id inexistente', async () => {
    const response = await request(app).get('/usuarios/999999999').set(admin.auth);
    expect(response.status).toBe(404);
  });

  it.each(['abc', '0', '-1', '1.5'])('400 para id inválido: %s', async (id) => {
    const response = await request(app).get(`/usuarios/${id}`).set(admin.auth);
    expect(response.status).toBe(400);
  });

  it('recusa ALUNO (403), mesmo consultando o próprio id', async () => {
    const response = await request(app)
      .get(`/usuarios/${aluno.user.id}`)
      .set(aluno.auth);
    expect(response.status).toBe(403);
  });

  it('recusa sem token (401)', async () => {
    const response = await request(app).get(`/usuarios/${aluno.user.id}`);
    expect(response.status).toBe(401);
  });
});