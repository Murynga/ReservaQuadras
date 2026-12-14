import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/prisma.js';
import { createAuthUser, removeAuthUsers } from './helpers/auth.js';

// Toda quadra criada nos testes começa com este prefixo, para a limpeza achar só as nossas.
const MARCA = `QT-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const FOTO_FALSA = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
); // PNG de 1x1 pixel

let admin;
let aluno;

beforeAll(async () => {
  admin = await createAuthUser({ papel: 'ADMIN' });
  aluno = await createAuthUser({ papel: 'ALUNO' });
});

afterEach(async () => {
  // Reserva aponta para quadra sem cascata: apagar as reservas primeiro.
  await prisma.reserva.deleteMany({
    where: { quadra: { nome: { startsWith: MARCA } } },
  });
  await prisma.quadra.deleteMany({ where: { nome: { startsWith: MARCA } } });
});

afterAll(removeAuthUsers);

function extrairLista(body) {
  if (Array.isArray(body)) return body;
  return body.data ?? body.quadras ?? [];
}

function extrairQuadra(body) {
  return body.data ?? body.quadra ?? body;
}

function criarQuadraNoBanco(overrides = {}) {
  return prisma.quadra.create({
    data: { nome: `${MARCA} Quadra`, local: 'Ginásio', ...overrides },
  });
}

function camposQuadra(overrides = {}) {
  return { nome: `${MARCA} Nova`, local: 'Ginásio', descricao: 'Quadra de teste', ...overrides };
}

/** POST /quadras como multipart (a rota usa upload.single('foto')). */
function postQuadra(auth, campos, comFoto = false) {
  const req = request(app).post('/quadras');
  if (auth) req.set(auth);
  Object.entries(campos).forEach(([chave, valor]) => req.field(chave, valor));
  if (comFoto) req.attach('foto', FOTO_FALSA, 'foto.png');
  return req;
}

describe('GET /quadras', () => {
  it('ALUNO lista quadras (200)', async () => {
    const quadra = await criarQuadraNoBanco();
    const response = await request(app).get('/quadras').set(aluno.auth);

    expect(response.status).toBe(200);
    expect(extrairLista(response.body).map((q) => q.id)).toContain(quadra.id);
  });

  it('ADMIN lista quadras (200)', async () => {
    const response = await request(app).get('/quadras').set(admin.auth);
    expect(response.status).toBe(200);
  });

  it('recusa sem token (401)', async () => {
    const response = await request(app).get('/quadras');
    expect(response.status).toBe(401);
  });
});

describe('GET /quadras/:id', () => {
  it('devolve a quadra existente (200)', async () => {
    const quadra = await criarQuadraNoBanco();
    const response = await request(app).get(`/quadras/${quadra.id}`).set(aluno.auth);

    expect(response.status).toBe(200);
    const corpo = extrairQuadra(response.body);
    expect(corpo.id).toBe(quadra.id);
    expect(corpo.nome).toBe(quadra.nome);
  });

  it('404 para quadra inexistente', async () => {
    const response = await request(app).get('/quadras/999999999').set(aluno.auth);
    expect(response.status).toBe(404);
  });

  it.each(['abc', '0', '-1', '1.5'])('400 para id inválido: %s', async (id) => {
    const response = await request(app).get(`/quadras/${id}`).set(aluno.auth);
    expect(response.status).toBe(400);
  });

  it('recusa sem token (401)', async () => {
    const response = await request(app).get('/quadras/1');
    expect(response.status).toBe(401);
  });
});

describe('GET /quadras/:id/horarios', () => {
  const DIA = '2030-01-15';

  it('devolve os horários de um dia (200)', async () => {
    const quadra = await criarQuadraNoBanco();
    const response = await request(app)
      .get(`/quadras/${quadra.id}/horarios`)
      .query({ data: DIA })
      .set(aluno.auth);

    expect(response.status).toBe(200);
    expect(response.body).toBeDefined();
  });

  it('mostra como ocupado o horário de uma reserva ativa', async () => {
    const quadra = await criarQuadraNoBanco();
    await prisma.reserva.create({
      data: {
        idAluno: aluno.user.id,
        idQuadra: quadra.id,
        data: new Date(DIA),
        hora: '08:00',
        duracao: 60,
        qtdParticipantes: 4,
      },
    });

    const response = await request(app)
      .get(`/quadras/${quadra.id}/horarios`)
      .query({ data: DIA })
      .set(aluno.auth);

    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).toContain('08:00');
  });

  it.each([undefined, 'abc', '2030-13-45'])('400 para data inválida: %s', async (data) => {
    const quadra = await criarQuadraNoBanco();
    const req = request(app).get(`/quadras/${quadra.id}/horarios`).set(aluno.auth);
    if (data) req.query({ data });
    expect((await req).status).toBe(400);
  });

  it('404 para quadra inexistente', async () => {
    const response = await request(app)
      .get('/quadras/999999999/horarios')
      .query({ data: DIA })
      .set(aluno.auth);
    expect(response.status).toBe(404);
  });

  it('recusa sem token (401)', async () => {
    const response = await request(app).get('/quadras/1/horarios').query({ data: DIA });
    expect(response.status).toBe(401);
  });
});

describe('POST /quadras', () => {
  it('ADMIN cria quadra (201) com status DISPONIVEL por padrão', async () => {
    const campos = camposQuadra();
    const response = await postQuadra(admin.auth, campos);

    expect(response.status).toBe(201);
    const salva = await prisma.quadra.findFirst({ where: { nome: campos.nome } });
    expect(salva).not.toBeNull();
    expect(salva.local).toBe(campos.local);
    expect(salva.status).toBe('DISPONIVEL');
  });

  it('ADMIN cria quadra com foto (upload) e guarda o caminho', async () => {
    const campos = camposQuadra();
    const response = await postQuadra(admin.auth, campos, true);

    expect(response.status).toBe(201);
    const salva = await prisma.quadra.findFirst({ where: { nome: campos.nome } });
    expect(salva.foto).toBeTruthy();
  });

  it('arquivo acima do limite retorna 413', async () => {
    const campos = camposQuadra();
    const arquivoGrande = Buffer.alloc(5 * 1024 * 1024 + 1);
    const req = request(app).post('/quadras').set(admin.auth);
    Object.entries(campos).forEach(([chave, valor]) => req.field(chave, valor));
    const response = await req.attach('foto', arquivoGrande, 'grande.png');

    expect(response.status).toBe(413);
  });

  it('campo de upload inesperado retorna 400', async () => {
    const campos = camposQuadra();
    const req = request(app).post('/quadras').set(admin.auth);
    Object.entries(campos).forEach(([chave, valor]) => req.field(chave, valor));
    const response = await req.attach('arquivo', Buffer.from('teste'), 'teste.png');

    expect(response.status).toBe(400);
  });

  it.each([
    { nome: '' },
    { local: '' },
    { status: 'STATUS_INEXISTENTE' },
  ])('400 para campo inválido: %j', async (overrides) => {
    const response = await postQuadra(admin.auth, camposQuadra(overrides));
    expect(response.status).toBe(400);
  });

  it('400 sem o nome', async () => {
    const semNome = { ...camposQuadra() };
    delete semNome.nome;
    const response = await postQuadra(admin.auth, semNome);
    expect(response.status).toBe(400);
  });

  it('recusa ALUNO (403)', async () => {
    const response = await postQuadra(aluno.auth, camposQuadra());
    expect(response.status).toBe(403);
  });

  it('recusa sem token (401)', async () => {
    const response = await postQuadra(undefined, camposQuadra());
    expect(response.status).toBe(401);
  });
});

describe('PUT /quadras/:id', () => {
  it('ADMIN atualiza a foto sem enviar outros campos (200)', async () => {
    const quadra = await criarQuadraNoBanco();

    const response = await request(app)
      .put(`/quadras/${quadra.id}`)
      .set(admin.auth)
      .attach('foto', FOTO_FALSA, 'foto.png');

    expect(response.status).toBe(200);
    const atualizada = await prisma.quadra.findUnique({ where: { id: quadra.id } });
    expect(atualizada.foto).toBeTruthy();
  });

  it('retorna 400 sem campo nem arquivo', async () => {
    const quadra = await criarQuadraNoBanco();

    const response = await request(app)
      .put(`/quadras/${quadra.id}`)
      .set(admin.auth);

    expect(response.status).toBe(400);
  });

  it('ADMIN atualiza a quadra (200)', async () => {
    const quadra = await criarQuadraNoBanco();
    const novoNome = `${MARCA} Renomeada`;

    const response = await request(app)
      .put(`/quadras/${quadra.id}`)
      .set(admin.auth)
      .field('nome', novoNome)
      .field('status', 'MANUTENCAO');

    expect(response.status).toBe(200);
    const atualizada = await prisma.quadra.findUnique({ where: { id: quadra.id } });
    expect(atualizada.nome).toBe(novoNome);
    expect(atualizada.status).toBe('MANUTENCAO');
  });

  it('ADMIN atualiza a foto da quadra', async () => {
    const quadra = await criarQuadraNoBanco();

    const response = await request(app)
      .put(`/quadras/${quadra.id}`)
      .set(admin.auth)
      .field('nome', quadra.nome)
      .attach('foto', FOTO_FALSA, 'foto.png');

    expect(response.status).toBe(200);
    const atualizada = await prisma.quadra.findUnique({ where: { id: quadra.id } });
    expect(atualizada.foto).toBeTruthy();
  });

  it('400 para status inválido', async () => {
    const quadra = await criarQuadraNoBanco();
    const response = await request(app)
      .put(`/quadras/${quadra.id}`)
      .set(admin.auth)
      .field('status', 'STATUS_INEXISTENTE');
    expect(response.status).toBe(400);
  });

  it('404 para quadra inexistente', async () => {
    const response = await request(app)
      .put('/quadras/999999999')
      .set(admin.auth)
      .field('nome', `${MARCA} Fantasma`);
    expect(response.status).toBe(404);
  });

  it('recusa ALUNO (403)', async () => {
    const quadra = await criarQuadraNoBanco();
    const response = await request(app)
      .put(`/quadras/${quadra.id}`)
      .set(aluno.auth)
      .field('nome', 'Tentativa');
    expect(response.status).toBe(403);
  });

  it('recusa sem token (401)', async () => {
    const response = await request(app).put('/quadras/1').field('nome', 'Tentativa');
    expect(response.status).toBe(401);
  });
});

describe('DELETE /quadras/:id', () => {
  it('ADMIN remove a quadra', async () => {
    const quadra = await criarQuadraNoBanco();
    const response = await request(app).delete(`/quadras/${quadra.id}`).set(admin.auth);

    expect([200, 204]).toContain(response.status);
    const removida = await prisma.quadra.findUnique({ where: { id: quadra.id } });
    expect(removida).toBeNull();
  });

  it('404 para quadra inexistente', async () => {
    const response = await request(app).delete('/quadras/999999999').set(admin.auth);
    expect(response.status).toBe(404);
  });

  it.each(['abc', '0', '-1'])('400 para id inválido: %s', async (id) => {
    const response = await request(app).delete(`/quadras/${id}`).set(admin.auth);
    expect(response.status).toBe(400);
  });

  it('recusa ALUNO (403) e a quadra continua existindo', async () => {
    const quadra = await criarQuadraNoBanco();
    const response = await request(app).delete(`/quadras/${quadra.id}`).set(aluno.auth);

    expect(response.status).toBe(403);
    const continua = await prisma.quadra.findUnique({ where: { id: quadra.id } });
    expect(continua).not.toBeNull();
  });

  it('recusa sem token (401)', async () => {
    const response = await request(app).delete('/quadras/1');
    expect(response.status).toBe(401);
  });

  // Regra ainda não definida pelo grupo: quadra que já tem reservas.
  it.todo('quadra com reservas: bloquear a remoção (409) ou apagar junto?');
});