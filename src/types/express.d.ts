import 'express';
import 'multer';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        role: 'ADMIN' | 'ALUNO';
      };
      validated?: {
        body?: unknown;
        params?: Record<string, unknown>;
        query?: Record<string, unknown>;
      };
    }

    namespace Multer {
      interface File {
        tipoDetectado?: string;
      }
    }
  }
}

export {};
