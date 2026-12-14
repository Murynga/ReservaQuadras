import multer from "multer";
import { AppError } from "../errors/AppError.js";

/**
 * Middleware global de tratamento de erros do Express.
 * Deve ser registrado por último no app.js (depois de todas as rotas).
 * @param {Error & { statusCode?: number, status?: number, code?: string, type?: string, details?: unknown }} err
 * @param {import("express").Request} _req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} _next
 */
export default function errorHandler(err, _req, res, _next) {
  void _req;
  void _next;

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "JSON malformado",
    });
  }

  if (err instanceof multer.MulterError) {
    const statusCode = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(statusCode).json({
      success: false,
      message:
        statusCode === 413
          ? "Arquivo acima do limite permitido"
          : "Erro no envio do arquivo",
    });
  }

  if (err?.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Corpo da requisição acima do limite permitido",
    });
  }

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