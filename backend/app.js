import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import reminderRoutes from './routes/reminderRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';


const app = express();
app.disable('x-powered-by');

const configuredOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : null;

app.use(
  cors(
    configuredOrigins
      ? { origin: configuredOrigins, credentials: true }
      : { origin: '*' }
  )
);
app.use(express.json({ limit: '16kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/reminders', reminderRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
