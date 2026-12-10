import { describe, it, expect, vi } from "vitest";
import { z } from "zod";
import validate from "../src/middlewares/validate.js";
import errorHandler from "../src/middlewares/errorHandler.js";
import { BadRequestError, NotFoundError } from "../src/errors/AppError.js";

function createMockRes() {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  res.set = vi.fn().mockReturnValue(res);
  return res;
}

describe("Middlewares - validate", () => {
  it("deve validar req.body com sucesso e chamar next()", () => {
    const schema = {
      body: z.object({ nome: z.string().min(2) }),
    };
    const req = { body: { nome: "Quadra Poliesportiva" } };
    const res = createMockRes();
    const next = vi.fn();

    validate(schema)(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.body).toEqual({ nome: "Quadra Poliesportiva" });
  });

  it("deve encaminhar BadRequestError para next() quando o body for inválido", () => {
    const schema = {
      body: z.object({ nome: z.string().min(2) }),
    };
    const req = { body: { nome: "" } };
    const res = createMockRes();
    const next = vi.fn();

    validate(schema)(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(BadRequestError);
    expect(err.statusCode).toBe(400);
  });
});

describe("Middlewares - errorHandler", () => {
  it("deve formatar corretamente um AppError (ex: NotFoundError 404)", () => {
    const err = new NotFoundError("Quadra não encontrada");
    const req = {};
    const res = createMockRes();
    const next = vi.fn();

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Quadra não encontrada",
    });
  });

  it("deve retornar 409 para erro de duplicidade do Prisma (P2002)", () => {
    const err = Object.assign(new Error("Unique constraint"), { code: "P2002" });
    const req = {};
    const res = createMockRes();
    const next = vi.fn();

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  it("deve retornar 500 para erros genéricos não tratados", () => {
    const err = new Error("Falha inesperada");
    const req = {};
    const res = createMockRes();
    const next = vi.fn();

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Erro interno do servidor",
    });
  });
});