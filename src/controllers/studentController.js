import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Lista todos os alunos com seus dados de usuário.
 * @param {import("express").Request} _req - Requisição HTTP não utilizada.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de listagem ou encaminhamento de erro.
 */
export async function getAll(_req, res, next) {
  try {
    const data = await prisma.aluno.findMany({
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
 * Busca um aluno pelo usuarioId (incluindo usuário e reservas).
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de busca ou encaminhamento de erro.
 */
export async function getById(req, res, next) {
  try {
    const data = await prisma.aluno.findUnique({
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
        reservas: true,
      },
    });

    if (!data) {
      return res.status(404).json({ success: false, message: "Aluno não encontrado" });
    }

    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

/**
 * Cadastra um novo aluno (criando Usuario e Aluno juntos).
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de criação ou encaminhamento de erro.
 */
export async function create(req, res, next) {
  try {
    const { nome, emailInstitucional, senha, curso, numMatricula } = req.body;

    const data = await prisma.aluno.create({
      data: {
        curso,
        numMatricula,
        usuario: {
          create: {
            nome,
            emailInstitucional,
            senha, // lembre-se de aplicar hash (bcrypt) antes de salvar
            role: "ALUNO",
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
      message: "Aluno cadastrado com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Atualiza parcialmente os dados de um aluno.
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de atualização ou encaminhamento de erro.
 */
export async function update(req, res, next) {
  try {
    const { nome, emailInstitucional, senha, curso, numMatricula } = req.body;

    const data = await prisma.aluno.update({
      where: { usuarioId: Number(req.params.id) },
      data: {
        ...(curso && { curso }),
        ...(numMatricula && { numMatricula }),
        ...(nome || emailInstitucional || senha
          ? {
              usuario: {
                update: {
                  ...(nome && { nome }),
                  ...(emailInstitucional && { emailInstitucional }),
                  ...(senha && { senha }),
                },
              },
            }
          : {}),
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

    res.status(200).json({
      success: true,
      message: "Aluno atualizado com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Remove um aluno (onDelete: Cascade remove Aluno ao deletar Usuario).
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
      message: "Aluno removido com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}