import * as studentService from '../services/studentService.js';

/**
 * Lista todos os alunos com seus dados de usuário.
 * @param {import("express").Request} _req - Requisição HTTP não utilizada.
 * @param {import("express").Response} res - Resposta HTTP.
 * @param {import("express").NextFunction} next - Encaminhador de erros.
 * @returns {Promise<void>} Resposta de listagem ou encaminhamento de erro.
 */
export async function getAll(_req, res, next) {
  try {
    const data = await studentService.listStudents();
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
    const data = await studentService.getStudentById(req.params.id);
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
    const data = await studentService.registerStudent(req.body);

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
    const data = await studentService.updateStudent(req.params.id, req.body);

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
    const data = await studentService.deleteStudent(req.params.id);

    res.status(200).json({
      success: true,
      message: "Aluno removido com sucesso",
      data,
    });
  } catch (error) {
    next(error);
  }
}