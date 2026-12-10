import dotenv from 'dotenv';
import { beforeAll, afterAll } from 'vitest';
// import prisma from '../src/prisma.js';

dotenv.config({ path: '.env.test', override: true });

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
});

afterAll(async () => {
  // Encerra a conexão com o banco para o Vitest não ficar travado no terminal após terminar
  // await prisma.$disconnect();
});