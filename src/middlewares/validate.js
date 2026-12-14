import { BadRequestError } from "../errors/AppError.js";

/**
 * Valida req.body, req.params e/ou req.query usando schemas do Zod.
 * @param {{ body?: import("zod").ZodTypeAny, params?: import("zod").ZodTypeAny, query?: import("zod").ZodTypeAny }} schemas
 * @returns {import("express").RequestHandler}
 */
export default function validate(schemas) {
  return (req, _res, next) => {
    try {
      req.validated = { body: undefined, params: undefined, query: undefined };

      if (schemas.params) {
        const parsedParams = schemas.params.safeParse(req.params);
        if (!parsedParams.success) {
          throw new BadRequestError("Parâmetros inválidos", parsedParams.error.flatten());
        }
        req.validated.params = parsedParams.data;
      }

      if (schemas.query) {
        const parsedQuery = schemas.query.safeParse(req.query);
        if (!parsedQuery.success) {
          throw new BadRequestError("Parâmetros de consulta inválidos", parsedQuery.error.flatten());
        }
        req.validated.query = parsedQuery.data;
      }

      if (schemas.body) {
        const parsedBody = schemas.body.safeParse(req.body);
        if (!parsedBody.success) {
          throw new BadRequestError("Dados inválidos", parsedBody.error.flatten());
        }
        req.body = parsedBody.data;
        req.validated.body = parsedBody.data;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}