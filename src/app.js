import express from 'express';
import helmet from 'helmet';
import corsConfig from './config/cors.js';
import routes from './routes/index.js';
import errorHandler from './middlewares/errorHandler.js';

const app = express();
app.use(helmet());
app.use(corsConfig);
app.use(express.json());
app.use(routes);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Rota não encontrada',
  });
});

// Deve ser o último: transforma os erros das rotas em respostas JSON
app.use(errorHandler);

export default app;
