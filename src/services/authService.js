import prisma from '../prisma.js';
import { signToken } from '../config/jwt.js';
import { comparePassword, hashPassword } from '../config/password.js';
import { UnauthorizedError } from '../errors/AppError.js';
import { badRequest, isValidEmail, notFound } from './serviceError.js';

// Hash usado quando o e-mail não existe, para que o tempo de resposta seja
// parecido com o de uma senha errada (evita descobrir e-mails cadastrados).
// É criado só na primeira vez que for preciso.
let dummyHashPromise;
const getDummyHash = () =>
  (dummyHashPromise ??= hashPassword('senha-descartavel-para-comparacao'));

const invalidCredentials = () => new UnauthorizedError('Credenciais inválidas');

/**
 * Autentica um usuário pelo e-mail institucional e senha.
 * Responde do mesmo jeito para e-mail inexistente e senha errada.
 * @param {{ emailInstitucional?: unknown, senha?: unknown }} [body]
 * @returns {Promise<{ token: string, user: object }>}
 */
export async function login({ emailInstitucional, senha } = {}) {
  if (
    !isValidEmail(emailInstitucional) ||
    typeof senha !== 'string' ||
    senha.length === 0
  ) {
    throw badRequest('Informe e-mail institucional e senha válidos');
  }

  const usuario = await prisma.usuario.findUnique({
    where: { emailInstitucional },
    select: { id: true, nome: true, emailInstitucional: true, role: true, senha: true },
  });

  const senhaConfere = await comparePassword(senha, usuario?.senha ?? (await getDummyHash()));
  if (!usuario || !senhaConfere) {
    throw invalidCredentials();
  }

  const user = {
    id: usuario.id,
    nome: usuario.nome,
    emailInstitucional: usuario.emailInstitucional,
    role: usuario.role,
  };
  return { token: signToken(user), user };
}

/**
 * Devolve os dados do usuário dono do token (sem a senha).
 * @param {number} id id do usuário, vindo de req.user.id
 */
export async function getMe(id) {
  const usuario = await prisma.usuario.findUnique({
    where: { id },
    select: { id: true, nome: true, emailInstitucional: true, role: true },
  });

  if (!usuario) {
    throw notFound('Usuário não encontrado');
  }

  return usuario;
}
