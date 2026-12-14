import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import routes from './routes/index.js';
import errorHandler from './middlewares/errorHandler.js';

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(routes);

// Deve ser o último: transforma os erros das rotas em respostas JSON
app.use(errorHandler);

export default app;
