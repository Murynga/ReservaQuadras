/**
 * Classe base para erros operacionais da aplicação.
 */
export class AppError extends Error {
  /**
   * @param {string} message - Mensagem descritiva do erro.
   * @param {number} [statusCode=500] - Código de status HTTP.
   * @param {unknown} [details=null] - Detalhes adicionais (ex: erros de validação).
   */
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Erro 400 - Dados ou parâmetros inválidos.
 */
export class BadRequestError extends AppError {
  /**
   * @param {string} [message]
   * @param {unknown} [details]
   */
  constructor(message = "Requisição inválida", details = null) {
    super(message, 400, details);
  }
}

/**
 * Erro 401 - Falha de autenticação ou token inválido/ausente (usado no auth.js).
 */
export class UnauthorizedError extends AppError {
  constructor(message = "Não autorizado") {
    super(message, 401);
  }
}

/**
 * Erro 403 - Usuário autenticado, mas sem permissão (ex: Aluno tentando rota de Admin).
 */
export class ForbiddenError extends AppError {
  constructor(message = "Acesso negado") {
    super(message, 403);
  }
}

/**
 * Erro 404 - Registro não encontrado (usado nos controllers/services).
 */
export class NotFoundError extends AppError {
  constructor(message = "Recurso não encontrado") {
    super(message, 404);
  }
}

/**
 * Erro 502 - Falha em um serviço externo necessário para a requisição.
 */
export class BadGatewayError extends AppError {
  constructor(message = "Falha no serviço externo") {
    super(message, 502);
  }
}

/**
 * Erro 409 - Conflito de dados (ex: horário de quadra já reservado ou matrícula/e-mail duplicado).
 */
export class ConflictError extends AppError {
  constructor(message = "Conflito de dados") {
    super(message, 409);
  }
}