import { Router } from 'express';

import * as authController from '../controllers/authController.js';
import * as studentController from '../controllers/studentController.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = Router();

// Cadastro de aluno (público)
// TODO (task Zod): ligar validate({ body: registerSchema }) aqui
router.post('/register', studentController.create);

// Login (público) -> retorna JWT
// TODO (task Zod): ligar validate({ body: loginSchema }) aqui
router.post('/login', authController.login);

// Dados do usuário logado
router.get('/me', authenticate, authController.me);

export default router;
