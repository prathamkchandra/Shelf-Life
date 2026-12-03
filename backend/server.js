import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';
import connectDB from './config/db.js';

const port = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await connectDB();

    const server = app.listen(port, () => {
      console.log(`ShelfLife API listening on http://localhost:${port}`);
    });

    const shutdown = (signal) => {
      console.log(`\n${signal} received — shutting down gracefully.`);
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('Failed to start ShelfLife API:', error.message);
    process.exit(1);
  }
}

startServer();
