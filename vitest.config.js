import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Permite usar describe, it, expect, beforeAll, etc., sem importar em cada arquivo
    globals: true,
    // Ambiente Node.js (API REST, sem navegador/DOM)
    environment: 'node',
    // Evita que arquivos de teste rodem em paralelo e causem conflito no banco (Prisma)
    fileParallelism: false,
    // Padrão onde o Vitest vai procurar seus arquivos de teste
    include: ['**/*.{test,spec}.js'],
    // Ignora pastas desnecessárias
    exclude: ['node_modules', 'dist', 'prisma'],
    // Limpa mocks automaticamente entre cada teste
    clearMocks: true,
  },
});