import { Router } from 'express';
import * as adminController from '../controllers/adminController.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/', adminController.getAll);
router.get('/:id', adminController.getById);
router.post('/admins', adminController.create);
router.put('/:id', adminController.update);
router.delete('/:id', adminController.remove);

export default router;
