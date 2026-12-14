import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs';
import { extname, resolve } from 'node:path';
import multer from 'multer';

const uploadDirectory = resolve('uploads/quadras');

const storage = multer.diskStorage({
  destination(_req, _file, callback) {
    mkdir(uploadDirectory, { recursive: true }, (error) => {
      callback(error, uploadDirectory);
    });
  },
  filename(_req, file, callback) {
    callback(null, `${randomUUID()}${extname(file.originalname)}`);
  },
});

export const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});
