import * as authService from '../services/authService.js';
import { getAuthenticatedUser } from '../middlewares/auth.middleware.js';

/**
 * Login: devolve o token JWT e os dados básicos do usuário.
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function login(req, res, next) {
  try {
    const { token, user } = await authService.login(req.body);
    res.status(200).json({ success: true, token, user });
  } catch (error) {
    next(error);
  }
}

/**
 * Dados do usuário logado (id vem do token, já validado pelo middleware).
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function me(req, res, next) {
  try {
    const data = await authService.getMe(getAuthenticatedUser(req).id);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}
