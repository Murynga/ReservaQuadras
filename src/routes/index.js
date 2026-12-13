import { Router } from 'express';

import authRoutes from './auth.routes.js';
import adminRoutes from './adminRoutes.js';
import studentRoutes from './studentRoutes.js';
import courtRoutes from './quadraRoutes.js';
import reserveRoutes from './reservaRoutes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

router.use('/auth', authRoutes);
router.use('/usuarios', adminRoutes);
router.use('/alunos', studentRoutes);
router.use('/quadras', courtRoutes);
router.use('/reservas', reserveRoutes);

export default router;
