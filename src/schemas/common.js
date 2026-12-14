import { z } from 'zod';

export const idParamsSchema = z.object({
  id: z.string().regex(/^[1-9]\d*$/).refine((value) => Number.isSafeInteger(Number(value))),
});

export const senhaSchema = z.string().min(8);
export const emailSchema = z.string().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
export const inteiroPositivoSchema = z.union([
  z.number().int().positive().safe(),
  z.string().regex(/^\d+$/).transform((value) => Number(value)).refine((value) =>
    Number.isSafeInteger(value) && value > 0,
  ),
]);

export const horaSchema = z.string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário inválido');

export const dataSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const [ano, mes, dia] = value.split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia;
}, 'Data inválida');

export const statusQuadraSchema = z.enum(['DISPONIVEL', 'INDISPONIVEL', 'MANUTENCAO']);
