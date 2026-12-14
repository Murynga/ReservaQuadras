import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/prisma.js';
import {
  adicionarDiasCivis,
  agoraEmSaoPaulo,
  diaDaSemana,
} from '../src/utils/reservaDateTime.js';
import { createAuthUser, removeAuthUsers } from './helpers/auth.js';

const temBancoDeTeste = Boolean(process.env.TEST_DATABASE_URL);

if (!temBancoDeTeste) {
  it.skip(
    'IGNORADO: TEST_DATABASE_URL não está configurada para o teste de concorrência',
    () => {},
  );
} else {
  const MARCA = `RC-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  let aluno;
  let quadra;

  beforeAll(async () => {
    aluno = await createAuthUser({ papel: 'ALUNO' });
    quadra = await prisma.quadra.create({
      data: { nome: `${MARCA} Concorrência`, local: 'Ginásio' },
    });
  });

  afterAll(async () => {
    await prisma.reserva.deleteMany({
      where: { quadra: { nome: { startsWith: MARCA } } },
    });
    await prisma.quadra.deleteMany({ where: { nome: { startsWith: MARCA } } });
    await removeAuthUsers();
  });

  function proximaDataUtil() {
    const hoje = agoraEmSaoPaulo().data;
    for (let dias = 1; dias <= 30; dias += 1) {
      const data = adicionarDiasCivis(hoje, dias);
      if ([1, 2, 3, 4, 5].includes(diaDaSemana(data))) return data;
    }
    throw new Error('Não foi encontrada uma data útil nos próximos 30 dias');
  }

  describe('concorrência de criação', () => {
    it('cria uma reserva e responde conflito para a outra requisição simultânea', async () => {
      const corpo = {
        idQuadra: quadra.id,
        data: proximaDataUtil(),
        hora: '10:00',
        duracao: 60,
        qtdParticipantes: 4,
      };

      const respostas = await Promise.all([
        request(app).post('/reservas').set(aluno.auth).send(corpo),
        request(app).post('/reservas').set(aluno.auth).send(corpo),
      ]);

      expect(respostas.map(({ status }) => status).sort()).toEqual([201, 409]);
    });
  });
}
