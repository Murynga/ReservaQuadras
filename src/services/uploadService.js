import { randomBytes } from 'node:crypto';
import { uploadFile } from '@uploadcare/upload-client';
import { AppError, BadGatewayError } from '../errors/AppError.js';
import { TIPOS_FOTO_QUADRA } from '../config/multer.js';

/**
 * @param {Buffer} buffer
 * @param {string} tipo
 * @returns {Promise<string>}
 */
export async function enviarFotoQuadra(buffer, tipo) {
  const publicKey = process.env.UPLOADCARE_PUBLIC_KEY?.trim();
  if (!publicKey) {
    throw new AppError('A variável UPLOADCARE_PUBLIC_KEY não está configurada', 500);
  }

  const extensao = Object.hasOwn(TIPOS_FOTO_QUADRA, tipo)
    ? TIPOS_FOTO_QUADRA[/** @type {keyof typeof TIPOS_FOTO_QUADRA} */ (tipo)]
    : undefined;
  if (!extensao || !Buffer.isBuffer(buffer)) {
    throw new AppError('Arquivo de foto inválido', 400);
  }

  const fileName = `quadra-${Date.now()}-${randomBytes(8).toString('hex')}.${extensao}`;

  try {
    const arquivo = await uploadFile(buffer, {
      publicKey,
      store: true,
      fileName,
      contentType: tipo,
    });
    if (typeof arquivo?.cdnUrl !== 'string' || !arquivo.cdnUrl) {
      throw new Error('URL pública ausente na resposta do provedor');
    }
    return arquivo.cdnUrl;
  } catch {
    throw new BadGatewayError('Falha ao enviar a foto para o serviço de armazenamento');
  }
}
