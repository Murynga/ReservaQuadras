import multer from 'multer';
import { badRequest } from '../services/serviceError.js';
import {
  LIMITE_FOTO_QUADRA_BYTES,
  TIPOS_FOTO_QUADRA,
} from '../config/multer.js';

/**
 * @param {Buffer} buffer
 * @returns {'image/jpeg' | 'image/png' | 'image/webp' | null}
 */
function detectarTipoImagem(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;

  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} _res
 * @param {import('express').NextFunction} next
 */
export function validarTipoFoto(req, _res, next) {
  if (!req.file) return next();

  const tipoDetectado = detectarTipoImagem(req.file.buffer);
  if (!tipoDetectado || tipoDetectado !== req.file.mimetype) {
    return next(badRequest('O conteúdo do arquivo não corresponde ao tipo declarado'));
  }

  req.file.tipoDetectado = tipoDetectado;
  return next();
}

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: LIMITE_FOTO_QUADRA_BYTES,
    files: 1,
  },
  fileFilter(_req, file, callback) {
    if (!Object.hasOwn(TIPOS_FOTO_QUADRA, file.mimetype)) {
      return callback(badRequest('Tipo de arquivo não permitido'));
    }
    return callback(null, true);
  },
});
