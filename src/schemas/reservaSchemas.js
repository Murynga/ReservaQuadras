import { z } from 'zod';
import { dataSchema, horaSchema, inteiroPositivoSchema } from './common.js';

export const criarReservaSchema = z.object({
  idAluno: z.unknown().optional(),
  idQuadra: inteiroPositivoSchema,
  data: dataSchema,
  hora: horaSchema,
  duracao: inteiroPositivoSchema,
  qtdParticipantes: inteiroPositivoSchema,
  descricao: z.union([z.string(), z.null()]).optional(),
}).strict();

export const atualizarReservaSchema = z.object({
  idQuadra: inteiroPositivoSchema.optional(),
  data: dataSchema.optional(),
  hora: horaSchema.optional(),
  duracao: inteiroPositivoSchema.optional(),
  qtdParticipantes: inteiroPositivoSchema.optional(),
  descricao: z.union([z.string(), z.null()]).optional(),
}).strict().refine((body) => Object.keys(body).length > 0, 'Nenhum dado para atualizar');
