import { Router } from 'express';

import * as authController from '../controllers/authController.js';
import * as studentController from '../controllers/studentController.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validate.js';
import { loginSchema, registerSchema } from '../schemas/authSchemas.js';

const router = Router();

// Cadastro de aluno (público)
router.post('/register', validate({ body: registerSchema }), studentController.create);

// Login (público) -> retorna JWT
router.post('/login', validate({ body: loginSchema }), authController.login);

// Dados do usuário logado
router.get('/me', authenticate, authController.me);

export default router;
