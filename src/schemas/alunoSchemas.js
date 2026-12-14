import { z } from 'zod';
import { emailSchema, senhaSchema } from './common.js';

export const criarAlunoSchema = z.object({
  nome: z.string().trim().min(1),
  emailInstitucional: emailSchema,
  senha: senhaSchema,
  curso: z.string().trim().min(1),
  numMatricula: z.string().trim().min(1),
}).strict();

export const atualizarAlunoSchema = z.object({
  nome: z.string().trim().min(1).optional(),
  emailInstitucional: emailSchema.optional(),
  senha: senhaSchema.optional(),
  curso: z.string().trim().min(1).optional(),
  numMatricula: z.string().trim().min(1).optional(),
}).strict().refine((body) => Object.keys(body).length > 0, 'Nenhum dado para atualizar');
