import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/utils/reservaDateTime.js', async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    agoraEmSaoPaulo: () => ({
      data: '2030-02-05',
      minutosDesdeMeiaNoite: 12 * 60,
      segundos: 0,
      milissegundos: 0,
    }),
  };
});

import prisma from '../src/prisma.js';
import {
  createReservation,
  updateReservation,
} from '../src/services/reserveService.js';

const entradaReserva = {
  idQuadra: 1,
  data: '2030-02-06',
  hora: '10:00',
  duracao: 60,
  qtdParticipantes: 4,
};

async function verificarP2034ComoConflito(operacao) {
  const transacao = vi
    .spyOn(prisma, '$transaction')
    .mockRejectedValueOnce({ code: 'P2034' });

  try {
    await expect(operacao()).rejects.toMatchObject({
      statusCode: 409,
      message: 'O horário já está reservado',
    });
    expect(transacao).toHaveBeenCalledOnce();
  } finally {
    transacao.mockRestore();
  }
}

describe('conversão de erro P2034 em conflito', () => {
  it('createReservation lança conflito 409', async () => {
    await verificarP2034ComoConflito(() =>
      createReservation({ id: 1 }, entradaReserva),
    );
  });

  it('updateReservation lança o mesmo conflito 409', async () => {
    await verificarP2034ComoConflito(() =>
      updateReservation(1, { descricao: 'Atualização' }),
    );
  });
});
