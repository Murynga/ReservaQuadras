import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const { uploadFileMock } = vi.hoisted(() => ({
  uploadFileMock: vi.fn(),
}));

vi.unmock('../src/services/uploadService.js');
vi.mock('@uploadcare/upload-client', () => ({
  uploadFile: uploadFileMock,
}));

import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/prisma.js';
import { createAuthUser, removeAuthUsers } from './helpers/auth.js';

const MARCA = `UP-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const URL_PUBLICA = 'https://test-uploadcare.invalid/foto-da-quadra';
const MARCA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MARCA_JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const MARCA_WEBP = Buffer.from('RIFF0000WEBP');

let admin;
let aluno;

beforeAll(async () => {
  admin = await createAuthUser({ papel: 'ADMIN' });
  aluno = await createAuthUser({ papel: 'ALUNO' });
});

beforeEach(() => {
  uploadFileMock.mockReset();
  uploadFileMock.mockResolvedValue({ cdnUrl: URL_PUBLICA });
});

afterEach(async () => {
  await prisma.quadra.deleteMany({ where: { nome: { startsWith: MARCA } } });
});

afterAll(async () => {
  await prisma.quadra.deleteMany({ where: { nome: { startsWith: MARCA } } });
  await removeAuthUsers();
});

function arquivo(tipo, bytes, originalname = 'arquivo.exe') {
  return { tipo, bytes, originalname };
}

function corpoQuadra(overrides = {}) {
  return {
    nome: `${MARCA} Quadra`,
    local: 'Ginásio',
    ...overrides,
  };
}

function requisicaoComArquivo(requisicao, imagem) {
  return requisicao.attach('foto', imagem.bytes, {
    filename: imagem.originalname,
    contentType: imagem.tipo,
  });
}

function postQuadra(campos, imagem, auth = admin.auth) {
  const requisicao = request(app).post('/quadras');
  if (auth) requisicao.set(auth);
  Object.entries(campos).forEach(([chave, valor]) =>
    requisicao.field(chave, valor),
  );
  return imagem ? requisicaoComArquivo(requisicao, imagem) : requisicao;
}

describe('upload de fotos das quadras', () => {
  it.each([
    ['JPEG', 'image/jpeg', Buffer.concat([MARCA_JPEG, Buffer.alloc(20)]), 'jpg'],
    ['PNG', 'image/png', Buffer.concat([MARCA_PNG, Buffer.alloc(20)]), 'png'],
    [
      'WebP',
      'image/webp',
      Buffer.concat([MARCA_WEBP, Buffer.alloc(20)]),
      'webp',
    ],
  ])('envia e grava a URL pública para %s', async (_nome, tipo, bytes, extensao) => {
    const campos = corpoQuadra();
    const response = await postQuadra(campos, arquivo(tipo, bytes));

    expect(response.status).toBe(201);
    const salva = await prisma.quadra.findUnique({
      where: { id: response.body.data.id },
    });
    expect(salva.foto).toBe(URL_PUBLICA);
    expect(uploadFileMock).toHaveBeenCalledTimes(1);

    const [bufferEnviado, opcoes] = uploadFileMock.mock.calls[0];
    expect(bufferEnviado).toEqual(bytes);
    expect(opcoes).toMatchObject({
      publicKey: 'uploadcare-public-key-ficticia-para-testes',
      store: true,
      contentType: tipo,
    });
    expect(opcoes.fileName).toMatch(
      new RegExp(`^quadra-\\d+-[a-f0-9]{16}\\.${extensao}$`),
    );
  });

  it('rejeita tipo declarado application/pdf', async () => {
    const response = await postQuadra(
      corpoQuadra(),
      arquivo('application/pdf', Buffer.from('%PDF-1.7')),
    );

    expect(response.status).toBe(400);
    expect(uploadFileMock).not.toHaveBeenCalled();
  });

  it('rejeita image/png com bytes de executável', async () => {
    const response = await postQuadra(
      corpoQuadra(),
      arquivo('image/png', Buffer.from('MZ')),
    );

    expect(response.status).toBe(400);
    expect(uploadFileMock).not.toHaveBeenCalled();
  });

  it('rejeita JPEG declarado com bytes de PNG', async () => {
    const response = await postQuadra(
      corpoQuadra(),
      arquivo('image/jpeg', Buffer.concat([MARCA_PNG, Buffer.alloc(20)])),
    );

    expect(response.status).toBe(400);
    expect(uploadFileMock).not.toHaveBeenCalled();
  });

  it('retorna 413 acima de 4 MB sem chamar o provedor', async () => {
    const tamanhoMaximo = 4 * 1024 * 1024;
    const bytes = Buffer.concat([
      MARCA_PNG,
      Buffer.alloc(tamanhoMaximo + 1 - MARCA_PNG.length),
    ]);
    const response = await postQuadra(
      corpoQuadra(),
      arquivo('image/png', bytes),
    );

    expect(response.status).toBe(413);
    expect(uploadFileMock).not.toHaveBeenCalled();
  });

  it('retorna 400 para um segundo arquivo no mesmo campo', async () => {
    const requisicao = request(app)
      .post('/quadras')
      .set(admin.auth)
      .field('nome', `${MARCA} Dois arquivos`)
      .field('local', 'Ginásio');
    requisicaoComArquivo(
      requisicao,
      arquivo('image/png', Buffer.concat([MARCA_PNG, Buffer.alloc(20)])),
    );
    requisicaoComArquivo(
      requisicao,
      arquivo('image/png', Buffer.concat([MARCA_PNG, Buffer.alloc(20)])),
    );
    const response = await requisicao;

    expect(response.status).toBe(400);
    expect(uploadFileMock).not.toHaveBeenCalled();
  });

  it('retorna 400 para campo de arquivo diferente de foto', async () => {
    const requisicao = request(app)
      .post('/quadras')
      .set(admin.auth)
      .field('nome', `${MARCA} Campo incorreto`)
      .field('local', 'Ginásio')
      .attach('arquivo', Buffer.concat([MARCA_PNG, Buffer.alloc(20)]), {
        filename: 'arquivo.png',
        contentType: 'image/png',
      });
    const response = await requisicao;

    expect(response.status).toBe(400);
    expect(uploadFileMock).not.toHaveBeenCalled();
  });

  it('responde 502 e não grava a quadra se o provedor falhar na criação', async () => {
    uploadFileMock.mockRejectedValueOnce(new Error('detalhe privado do provedor'));
    const campos = corpoQuadra();
    const response = await postQuadra(
      campos,
      arquivo('image/png', Buffer.concat([MARCA_PNG, Buffer.alloc(20)])),
    );

    expect(response.status).toBe(502);
    expect(response.body.message).not.toContain('detalhe privado');
    expect(
      await prisma.quadra.findFirst({ where: { nome: campos.nome } }),
    ).toBeNull();
  });

  it('responde 502 e preserva a quadra se o provedor falhar na edição', async () => {
    const original = await prisma.quadra.create({
      data: {
        ...corpoQuadra(),
        foto: 'https://old-uploadcare.invalid/foto-anterior',
      },
    });
    uploadFileMock.mockRejectedValueOnce(new Error('detalhe privado do provedor'));

    const response = await requisicaoComArquivo(
      request(app)
        .put(`/quadras/${original.id}`)
        .set(admin.auth)
        .field('nome', `${MARCA} Nome não gravado`),
      arquivo('image/png', Buffer.concat([MARCA_PNG, Buffer.alloc(20)])),
    );

    expect(response.status).toBe(502);
    expect(response.body.message).not.toContain('detalhe privado');
    const atual = await prisma.quadra.findUnique({
      where: { id: original.id },
    });
    expect(atual.nome).toBe(original.nome);
    expect(atual.foto).toBe(original.foto);
  });

  it('responde 404 ao editar quadra inexistente sem chamar o provedor', async () => {
    const response = await requisicaoComArquivo(
      request(app)
        .put('/quadras/999999999')
        .set(admin.auth)
        .field('nome', `${MARCA} Inexistente`),
      arquivo('image/png', Buffer.concat([MARCA_PNG, Buffer.alloc(20)])),
    );

    expect(response.status).toBe(404);
    expect(uploadFileMock).not.toHaveBeenCalled();
  });

  it('rejeita dados inválidos antes de chamar o provedor', async () => {
    const response = await postQuadra(
      corpoQuadra({ nome: '' }),
      arquivo('image/png', Buffer.concat([MARCA_PNG, Buffer.alloc(20)])),
    );

    expect(response.status).toBe(400);
    expect(uploadFileMock).not.toHaveBeenCalled();
  });

  it('cria e edita quadra sem arquivo', async () => {
    const campos = corpoQuadra();
    const criada = await postQuadra(campos);
    expect(criada.status).toBe(201);

    const editada = await request(app)
      .put(`/quadras/${criada.body.data.id}`)
      .set(admin.auth)
      .field('nome', `${MARCA} Atualizada`);

    expect(editada.status).toBe(200);
    expect(uploadFileMock).not.toHaveBeenCalled();
  });

  it.each([
    ['sem token', undefined, 401],
    ['com papel ALUNO', () => aluno.auth, 403],
  ])('rejeita upload %s antes de chamar o provedor', async (_caso, auth, status) => {
    const credencial = typeof auth === 'function' ? auth() : auth ?? null;
    const response = await postQuadra(
      corpoQuadra(),
      arquivo('image/png', Buffer.concat([MARCA_PNG, Buffer.alloc(20)])),
      credencial,
    );

    expect(response.status).toBe(status);
    expect(uploadFileMock).not.toHaveBeenCalled();
  });

  it('retorna erro de configuração sem chamar o provedor quando falta a chave', async () => {
    const chaveAnterior = process.env.UPLOADCARE_PUBLIC_KEY;
    delete process.env.UPLOADCARE_PUBLIC_KEY;

    try {
      const response = await postQuadra(
        corpoQuadra(),
        arquivo('image/png', Buffer.concat([MARCA_PNG, Buffer.alloc(20)])),
      );
      expect(response.status).toBe(500);
      expect(response.body.message).toContain('UPLOADCARE_PUBLIC_KEY');
      expect(uploadFileMock).not.toHaveBeenCalled();
    } finally {
      if (chaveAnterior === undefined) {
        delete process.env.UPLOADCARE_PUBLIC_KEY;
      } else {
        process.env.UPLOADCARE_PUBLIC_KEY = chaveAnterior;
      }
    }
  });
});
