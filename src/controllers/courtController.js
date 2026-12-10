import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Lista todas as quadras cadastradas.
 * @param {import("express").Request} _req - Requisição HTTP não utilizada.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de listagem ou encaminhamento de erro.
 */
export async function getAll(_req, res, next) {
  try {
    const data = await prisma.quadra.findMany({
      orderBy: { nome: "asc" },
    });
    res.status(200).json({ success: true, data, total: data.length });
  } catch (error) {
    next(error);
  }
}

/**
 * Busca uma quadra pelo ID (incluindo suas reservas).
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de busca ou encaminhamento de erro.
 */
export async function getById(req, res, next) {
  try {
    const data = await prisma.quadra.findUnique({
      where: { id: Number(req.params.id) },
      include: { reservas: true },
    });

    if (!data) {
      return res.status(404).json({ success: false, message: "Quadra não encontrada" });
    }

    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

/**
 * Cadastra uma nova quadra.
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de criação ou encaminhamento de erro.
 */
export async function create(req, res, next) {
  try {
    const data = await prisma.quadra.create({
      data: req.body,
    });
    res.status(201).json({
      success: true,
      message: "Quadra criada com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Atualiza parcialmente os dados de uma quadra.
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de atualização ou encaminhamento de erro.
 */
export async function update(req, res, next) {
  try {
    const data = await prisma.quadra.update({
      where: { id: Number(req.params.id) },
      data: req.body,
    });
    res.status(200).json({
      success: true,
      message: "Quadra atualizada com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Remove uma quadra existente.
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de remoção ou encaminhamento de erro.
 */
export async function remove(req, res, next) {
  try {
    const data = await prisma.quadra.delete({
      where: { id: Number(req.params.id) },
    });
    res.status(200).json({
      success: true,
      message: "Quadra removida com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}