import { describe, it, expect, vi } from "vitest";
import { z } from "zod";
import multer from "multer";
import request from "supertest";
import app from "../src/app.js";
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

  it("deve retornar 400 para JSON malformado", () => {
    const err = Object.assign(new SyntaxError("JSON inválido"), {
      status: 400,
      body: "{",
    });
    const req = {};
    const res = createMockRes();

    errorHandler(err, req, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "JSON malformado",
    });
  });

  it("deve retornar 400 para erro comum do Multer", () => {
    const err = new multer.MulterError("LIMIT_UNEXPECTED_FILE");
    const req = {};
    const res = createMockRes();

    errorHandler(err, req, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("deve retornar 413 quando o arquivo excede o limite", () => {
    const err = new multer.MulterError("LIMIT_FILE_SIZE");
    const req = {};
    const res = createMockRes();

    errorHandler(err, req, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(413);
  });
});

describe("Erros HTTP da aplicação", () => {
  it("deve retornar 400 para JSON malformado", async () => {
    const response = await request(app)
      .post("/auth/register")
      .set("Content-Type", "application/json")
      .send('{"nome":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      message: "JSON malformado",
    });
  });

  it("deve retornar 404 em JSON para rota inexistente", async () => {
    const response = await request(app).get("/rota-inexistente");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: "Rota não encontrada",
    });
  });
});