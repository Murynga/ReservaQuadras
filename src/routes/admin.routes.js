import { Router } from 'express';

import { adminService } from '../services/adminService.js';

const router = Router();

router.post('/', async (req, res, next) => {
  try {
    const admin = await adminService.create(req.body);
    res.status(201).json(admin);
  } catch (error) {
    next(error);
  }
});

router.get('/', async (_req, res, next) => {
  try {
    const admins = await adminService.findAll();
    res.json(admins);
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const admin = await adminService.findById(req.params.id);

    if (!admin) {
      return res.status(404).json({ message: 'Administrador não encontrado' });
    }

    res.json(admin);
  } catch (error) {
    next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const admin = await adminService.update(req.params.id, req.body);
    res.json(admin);
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await adminService.remove(req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
