import { describe, it } from 'vitest';

describe('POST /reservas', () => {
  it.todo('ALUNO cria reserva (201)');
  it.todo('400 para corpo inválido (data, hora HH:mm, duração, participantes)');
  it.todo('404 para quadra inexistente');
  it.todo('409 para horário já reservado (conflito)');
  it.todo('permite reservar o mesmo horário se a anterior foi cancelada');
  it.todo('recusa quadra que não está disponível');
  it.todo('recusa ADMIN (403) e sem token (401)');
});

describe('GET /reservas/minhas', () => {
  it.todo('devolve só as reservas do aluno logado');
  it.todo('recusa ADMIN (403)');
});

describe('GET /reservas (admin)', () => {
  it.todo('ADMIN lista todas as reservas (200)');
  it.todo('recusa ALUNO (403)');
});

describe('GET /reservas/:id', () => {
  it.todo('dono vê a própria reserva (200)');
  it.todo('ADMIN vê qualquer reserva (200)');
  it.todo('outro ALUNO não vê reserva alheia (403)');
  it.todo('404 para reserva inexistente');
});

describe('PUT /reservas/:id (admin)', () => {
  it.todo('ADMIN atualiza reserva (200)');
  it.todo('409 se a alteração gerar conflito de horário');
  it.todo('recusa ALUNO (403)');
});

describe('PATCH /reservas/:id/cancelar', () => {
  it.todo('dono cancela a própria reserva (200)');
  it.todo('ADMIN cancela qualquer reserva (200)');
  it.todo('outro ALUNO não cancela reserva alheia (403)');
  it.todo('cancelar reserva já cancelada é recusado');
  it.todo('404 para reserva inexistente');
});