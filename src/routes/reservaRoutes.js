import { Router } from 'express';

import * as reservaController from '../controllers/reservController.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

// TODO (task Zod): ligar validate({ body: ... }) nas rotas de escrita

router.use(authenticate);

// Aluno: criar reserva e ver as próprias reservas
router.post('/', authorize('ALUNO'), reservaController.create);
router.get('/minhas', authorize('ALUNO'), reservaController.listMinhas);

// Admin: ver/gerenciar todas as reservas
router.get('/', authorize('ADMIN'), reservaController.getAll);
router.put('/:id', authorize('ADMIN'), reservaController.update);

// Aluno (dono da reserva) ou admin: detalhe e cancelamento.
// A checagem de "dono da reserva" fica na service.
router.get('/:id', reservaController.getById);
router.patch('/:id/cancelar', reservaController.cancel);

export default router;
