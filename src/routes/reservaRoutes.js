import { Router } from 'express';

import * as reservaController from '../controllers/reservController.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.js';
import { idParamsSchema } from '../schemas/common.js';
import { atualizarReservaSchema, criarReservaSchema } from '../schemas/reservaSchemas.js';

const router = Router();

router.use(authenticate);

// Aluno: criar reserva e ver as próprias reservas
router.post('/', authorize('ALUNO'), validate({ body: criarReservaSchema }), reservaController.create);
router.get('/minhas', authorize('ALUNO'), reservaController.listMinhas);

// Admin: ver/gerenciar todas as reservas
router.get('/', authorize('ADMIN'), reservaController.getAll);
router.put(
  '/:id',
  authorize('ADMIN'),
  validate({ params: idParamsSchema, body: atualizarReservaSchema }),
  reservaController.update,
);

// Aluno (dono da reserva) ou admin: detalhe e cancelamento.
// A checagem de "dono da reserva" fica na service.
router.get('/:id', validate({ params: idParamsSchema }), reservaController.getById);
router.patch(
  '/:id/cancelar',
  validate({ params: idParamsSchema }),
  reservaController.cancel,
);

export default router;
