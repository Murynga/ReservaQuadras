import { describe, it } from 'vitest';

describe('GET /usuarios', () => {
  it.todo('lista usuários para ADMIN (200)');
  it.todo('recusa ALUNO (403)');
  it.todo('recusa sem token (401)');
  it.todo('não devolve o hash da senha');
});

describe('GET /usuarios/:id', () => {
  it.todo('devolve o usuário para ADMIN (200)');
  it.todo('404 para id inexistente');
  it.todo('400 para id inválido (abc, 0, -1, 1.5)');
  it.todo('recusa ALUNO (403)');
});

describe('POST /usuarios/admins', () => {
  it.todo('ADMIN cadastra outro admin (201)');
  it.todo('400 para corpo inválido (nome, e-mail, senha)');
  it.todo('409 para e-mail já cadastrado');
  it.todo('recusa ALUNO (403) e sem token (401)');
});