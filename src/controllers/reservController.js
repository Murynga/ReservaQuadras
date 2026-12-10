import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Lista todas as reservas (incluindo dados do aluno e da quadra).
 * @param {import("express").Request} _req - Requisição HTTP não utilizada.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de listagem ou encaminhamento de erro.
 */
export async function getAll(_req, res, next) {
  try {
    const data = await prisma.reserva.findMany({
      include: {
        aluno: {
          include: {
            usuario: { select: { id: true, nome: true, emailInstitucional: true } },
          },
        },
        quadra: true,
      },
      orderBy: [{ data: "asc" }, { hora: "asc" }],
    });
    res.status(200).json({ success: true, data, total: data.length });
  } catch (error) {
    next(error);
  }
}

/**
 * Busca uma reserva pelo ID.
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de busca ou encaminhamento de erro.
 */
export async function getById(req, res, next) {
  try {
    const data = await prisma.reserva.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        aluno: {
          include: {
            usuario: { select: { id: true, nome: true, emailInstitucional: true } },
          },
        },
        quadra: true,
      },
    });

    if (!data) {
      return res.status(404).json({ success: false, message: "Reserva não encontrada" });
    }

    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

/**
 * Cria uma nova reserva de quadra.
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de criação ou encaminhamento de erro.
 */
export async function create(req, res, next) {
  try {
    const { idAluno, idQuadra, data: dataReserva, hora, duracao, descricao, qtdParticipantes } = req.body;

    const data = await prisma.reserva.create({
      data: {
        idAluno: Number(idAluno),
        idQuadra: Number(idQuadra),
        data: new Date(dataReserva),
        hora,
        duracao: Number(duracao),
        descricao,
        qtdParticipantes: Number(qtdParticipantes),
      },
    });

    res.status(201).json({
      success: true,
      message: "Reserva criada com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Atualiza parcialmente uma reserva (ex: alterar status para CANCELADA ou editar horários).
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de atualização ou encaminhamento de erro.
 */
export async function update(req, res, next) {
  try {
    const payload = { ...req.body };
    if (payload.data) payload.data = new Date(payload.data);
    if (payload.idAluno) payload.idAluno = Number(payload.idAluno);
    if (payload.idQuadra) payload.idQuadra = Number(payload.idQuadra);
    if (payload.duracao) payload.duracao = Number(payload.duracao);
    if (payload.qtdParticipantes) payload.qtdParticipantes = Number(payload.qtdParticipantes);

    const data = await prisma.reserva.update({
      where: { id: Number(req.params.id) },
      data: payload,
    });

    res.status(200).json({
      success: true,
      message: "Reserva atualizada com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Remove uma reserva existente.
 * @param {import("express").Request} req - Requisição HTTP.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de remoção ou encaminhamento de erro.
 */
export async function remove(req, res, next) {
  try {
    const data = await prisma.reserva.delete({
      where: { id: Number(req.params.id) },
    });

    res.status(200).json({
      success: true,
      message: "Reserva removida com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}