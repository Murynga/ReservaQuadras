import { z } from 'zod';
import { emailSchema, senhaSchema } from './common.js';

export const registerSchema = z.object({
  nome: z.string().trim().min(1),
  emailInstitucional: emailSchema,
  senha: senhaSchema,
  curso: z.string().trim().min(1),
  numMatricula: z.string().trim().min(1),
}).strict();

export const loginSchema = z.object({
  emailInstitucional: emailSchema,
  senha: z.string().min(1),
}).strict();
