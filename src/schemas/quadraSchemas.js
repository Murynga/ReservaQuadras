import { z } from 'zod';
import { dataSchema, statusQuadraSchema } from './common.js';

export const criarQuadraSchema = z.object({
  nome: z.string().trim().min(1),
  local: z.string().trim().min(1),
  descricao: z.union([z.string(), z.null()]).optional(),
  status: statusQuadraSchema.optional(),
}).strict();

export const atualizarQuadraSchema = z.object({
  nome: z.string().trim().min(1).optional(),
  local: z.string().trim().min(1).optional(),
  descricao: z.union([z.string(), z.null()]).optional(),
  status: statusQuadraSchema.optional(),
}).strict();

export const horarioQuadraQuerySchema = z.object({
  data: dataSchema,
});
