import { Router } from 'express';

import * as quadraController from '../controllers/courtController.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { upload, validarTipoFoto } from '../middlewares/upload.middleware.js';
import { CAMPO_FOTO_QUADRA } from '../config/multer.js';
import validate from '../middlewares/validate.js';
import { BadRequestError } from '../errors/AppError.js';
import { idParamsSchema } from '../schemas/common.js';
import {
  atualizarQuadraSchema,
  criarQuadraSchema,
  horarioQuadraQuerySchema,
} from '../schemas/quadraSchemas.js';

const router = Router();

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} _res
 * @param {import('express').NextFunction} next
 */
function exigirCampoOuArquivo(req, _res, next) {
  if (Object.keys(req.body ?? {}).length === 0 && !req.file) {
    return next(new BadRequestError('Nenhum dado para atualizar'));
  }
  return next();
}

// Consulta (qualquer usuário autenticado)
router.get('/', authenticate, quadraController.getAll);
router.get('/:id', authenticate, validate({ params: idParamsSchema }), quadraController.getById);

// Horários livres/ocupados de uma quadra em um dia: GET /quadras/:id/horarios?data=2026-10-20
router.get(
  '/:id/horarios',
  authenticate,
  validate({ params: idParamsSchema, query: horarioQuadraQuerySchema }),
  quadraController.getSchedule,
);

// Gerenciamento (somente admin). "foto" é o campo do upload (multipart/form-data)
router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  upload.single(CAMPO_FOTO_QUADRA),
  validarTipoFoto,
  validate({ body: criarQuadraSchema }),
  quadraController.create,
);

router.put(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  upload.single(CAMPO_FOTO_QUADRA),
  validarTipoFoto,
  exigirCampoOuArquivo,
  validate({ params: idParamsSchema, body: atualizarQuadraSchema }),
  quadraController.update,
);

router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validate({ params: idParamsSchema }),
  quadraController.remove,
);

export default router;
