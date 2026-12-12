import { describe, it } from 'vitest';

describe('GET /quadras e /quadras/:id', () => {
  it.todo('lista quadras para qualquer usuário autenticado (200)');
  it.todo('401 sem token');
  it.todo('detalhe de uma quadra existente (200)');
  it.todo('404 para quadra inexistente');
  it.todo('400 para id inválido');
});

describe('GET /quadras/:id/horarios', () => {
  it.todo('devolve horários livres e ocupados de um dia');
  it.todo('400 sem data ou com data inválida');
  it.todo('404 para quadra inexistente');
});

describe('POST /quadras', () => {
  it.todo('ADMIN cria quadra (201)');
  it.todo('ADMIN cria quadra com foto (upload)');
  it.todo('400 para campos inválidos (nome, local)');
  it.todo('recusa ALUNO (403) e sem token (401)');
});

describe('PUT /quadras/:id', () => {
  it.todo('ADMIN atualiza quadra (200)');
  it.todo('404 para quadra inexistente');
  it.todo('400 para corpo inválido');
  it.todo('recusa ALUNO (403)');
});

describe('DELETE /quadras/:id', () => {
  it.todo('ADMIN remove quadra (204 ou 200)');
  it.todo('404 para quadra inexistente');
  it.todo('recusa ALUNO (403)');
});