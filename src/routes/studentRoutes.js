import { Router } from 'express';
import * as studentController from '../controllers/studentController.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.js';
import { idParamsSchema } from '../schemas/common.js';
import { atualizarAlunoSchema, criarAlunoSchema } from '../schemas/alunoSchemas.js';

const router = Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/', studentController.getAll);
router.get('/:id', validate({ params: idParamsSchema }), studentController.getById);
router.post('/', validate({ body: criarAlunoSchema }), studentController.create);
router.put('/:id', validate({ params: idParamsSchema, body: atualizarAlunoSchema }), studentController.update);
router.delete('/:id', validate({ params: idParamsSchema }), studentController.remove);

export default router;
