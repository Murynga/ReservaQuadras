import { z } from 'zod';
import { emailSchema, senhaSchema } from './common.js';

export const criarUsuarioAdminSchema = z.object({
  nome: z.string().trim().min(1),
  emailInstitucional: emailSchema,
  senha: senhaSchema,
}).strict();

export const atualizarUsuarioAdminSchema = z.object({
  nome: z.string().trim().min(1).optional(),
  emailInstitucional: emailSchema.optional(),
  senha: senhaSchema.optional(),
}).strict().refine((body) => Object.keys(body).length > 0, 'Nenhum dado para atualizar');
