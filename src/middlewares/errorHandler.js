import { AppError } from "../errors/AppError.js";

/**
 * Middleware global de tratamento de erros do Express.
 * Deve ser registrado por último no app.js (depois de todas as rotas).
 * @param {Error & { statusCode?: number, code?: string, details?: unknown }} err
 * @param {import("express").Request} _req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} _next
 */
export default function errorHandler(err, _req, res, _next) {
  void _req;
  void _next;

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Erros conhecidos do Prisma
  if (err.code === "P2002") {
    return res.status(409).json({
      success: false,
      message: "Já existe um registro cadastrado com este dado único",
    });
  }

  if (err.code === "P2025") {
    return res.status(404).json({
      success: false,
      message: "Registro não encontrado",
    });
  }

  console.error(err);
  return res.status(500).json({
    success: false,
    message: "Erro interno do servidor",
  });
}