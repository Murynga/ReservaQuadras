import bcrypt from 'bcryptjs';

const saltRounds = () => Number(process.env.BCRYPT_SALT_ROUNDS ?? 10);

/**
 * Gera o hash (bcrypt) de uma senha em texto puro.
 * @param {string} senha
 * @returns {Promise<string>}
 */
export function hashPassword(senha) {
  return bcrypt.hash(senha, saltRounds());
}

/**
 * Compara uma senha em texto puro com o hash guardado no banco.
 * @param {string} senha
 * @param {string} hash
 * @returns {Promise<boolean>}
 */
export function comparePassword(senha, hash) {
  return bcrypt.compare(senha, hash);
}
