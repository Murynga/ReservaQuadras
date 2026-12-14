import cors from 'cors';

export function parseOrigins(value = '') {
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

const allowedOrigins = parseOrigins(process.env.CORS_ORIGINS);

const corsConfig = cors({
  origin(origin, callback) {
    callback(null, origin !== undefined && allowedOrigins.includes(origin));
  },

  allowedHeaders: ['Content-Type', 'Authorization'],

  exposedHeaders: ['Deprecation', 'Sunset', 'Link'],

  maxAge: 600,
});

export default corsConfig;
