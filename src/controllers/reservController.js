import prisma from '../prisma.js';
import * as reserveService from '../services/reserveService.js';

/**
 * Lista todas as reservas (incluindo dados do aluno e da quadra).
 * @param {import("express").Request} _req - Requisição HTTP não utilizada.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de listagem ou encaminhamento de erro.
 */
export async function getAll(_req, res, next) {
  try {
    const data = await reserveService.listReservations();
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
    const data = await reserveService.getReservationById(req.params.id, req.user);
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
    const data = await reserveService.createReservation(req.user, req.body);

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
    const data = await reserveService.updateReservation(req.params.id, req.body);

    res.status(200).json({
      success: true,
      message: "Reserva atualizada com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function listMinhas(req, res, next) {
  try {
    const data = await reserveService.listStudentReservations(req.user);
    res.status(200).json({ success: true, data, total: data.length });
  } catch (error) {
    next(error);
  }
}

export async function cancel(req, res, next) {
  try {
    const data = await reserveService.cancelReservation(req.params.id, req.user);
    res.status(200).json({
      success: true,
      message: 'Reserva cancelada com sucesso',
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