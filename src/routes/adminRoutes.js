import { Router } from 'express';
import * as adminController from '../controllers/adminController.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.js';
import { idParamsSchema } from '../schemas/common.js';
import { atualizarUsuarioAdminSchema, criarUsuarioAdminSchema } from '../schemas/usuarioSchemas.js';

const router = Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/', adminController.getAll);
router.get('/:id', validate({ params: idParamsSchema }), adminController.getById);
router.post('/admins', validate({ body: criarUsuarioAdminSchema }), adminController.create);
router.put('/:id', validate({ params: idParamsSchema, body: atualizarUsuarioAdminSchema }), adminController.update);
router.delete('/:id', validate({ params: idParamsSchema }), adminController.remove);

export default router;
