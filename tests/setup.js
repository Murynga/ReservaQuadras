import { afterAll } from 'vitest';
import prisma from '../src/prisma.js';

// Garante que nada rode fora do modo de teste.
process.env.NODE_ENV = 'test';

// O banco de testes vem do vitest.config.js (TEST_DATABASE_URL -> DATABASE_URL).
// Este setup não carrega o .env de desenvolvimento de propósito.

afterAll(async () => {
  // Encerra a conexão com o banco para o Vitest não ficar travado no terminal após terminar
  await prisma.$disconnect();
});