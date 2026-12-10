import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Lista todos os administradores com seus dados de usuário.
 * @param {import("express").Request} _req - Requisição HTTP não utilizada.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de listagem ou encaminhamento de erro.
 */
export async function getAll(_req, res, next) {
  try {
    const data = await prisma.admin.findMany({
      include: {
        usuario: {
          select: {
            id: true,
            nome: true,
            emailInstitucional: true,
            role: true,
            criadoEm: true,
          },
        },
      },
    });
    res.status(200).json({ success: true, data, total: data.length });
  } catch (error) {
    next(error);
  }
}

/**
 * Busca um administrador pelo usuarioId.
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de busca ou encaminhamento de erro.
 */
export async function getById(req, res, next) {
  try {
    const data = await prisma.admin.findUnique({
      where: { usuarioId: Number(req.params.id) },
      include: {
        usuario: {
          select: {
            id: true,
            nome: true,
            emailInstitucional: true,
            role: true,
            criadoEm: true,
          },
        },
      },
    });

    if (!data) {
      return res.status(404).json({ success: false, message: "Administrador não encontrado" });
    }

    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

/**
 * Cria um novo administrador (criando o registro em Usuario e Admin).
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de criação ou encaminhamento de erro.
 */
export async function create(req, res, next) {
  try {
    const { nome, emailInstitucional, senha } = req.body;

    const data = await prisma.admin.create({
      data: {
        usuario: {
          create: {
            nome,
            emailInstitucional,
            senha, // lembre-se de aplicar hash (bcrypt) antes de salvar
            role: "ADMIN",
          },
        },
      },
      include: {
        usuario: {
          select: {
            id: true,
            nome: true,
            emailInstitucional: true,
            role: true,
            criadoEm: true,
          },
        },
      },
    });

    res.status(201).json({
      success: true,
      message: "Administrador criado com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Atualiza parcialmente os dados de um administrador.
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de atualização ou encaminhamento de erro.
 */
export async function update(req, res, next) {
  try {
    const data = await prisma.usuario.update({
      where: { id: Number(req.params.id) },
      data: req.body,
      select: {
        id: true,
        nome: true,
        emailInstitucional: true,
        role: true,
        criadoEm: true,
      },
    });

    res.status(200).json({
      success: true,
      message: "Administrador atualizado com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Remove um administrador (onDelete: Cascade remove Admin ao deletar Usuario).
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de remoção ou encaminhamento de erro.
 */
export async function remove(req, res, next) {
  try {
    const data = await prisma.usuario.delete({
      where: { id: Number(req.params.id) },
      select: {
        id: true,
        nome: true,
        emailInstitucional: true,
      },
    });

    res.status(200).json({
      success: true,
      message: "Administrador removido com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}