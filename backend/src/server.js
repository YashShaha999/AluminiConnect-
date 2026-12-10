import './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { User } from './models/User.js';
import { bootstrapAdminFromEnv } from './services/adminBootstrap.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 5000);
const HOST = process.env.HOST || '0.0.0.0';

function validateProductionEnv() {
  if (process.env.NODE_ENV !== 'production') return;
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required when NODE_ENV=production.');
  }
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required when NODE_ENV=production.');
  }
}

async function startServer() {
  validateProductionEnv();
  await connectDB();
  await User.syncIndexes();

  const bootstrapRes = await bootstrapAdminFromEnv();
  if (bootstrapRes.bootstrapped) {
    console.log(`Bootstrapped initial Institute Admin: ${bootstrapRes.email}`);
  }

  const app = createApp();
  const server = app.listen(PORT, HOST, () => {
    console.log(`AluminiConnect Express & MongoDB API running at http://${HOST}:${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down AluminiConnect API...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start AluminiConnect backend:', err);
  process.exit(1);
});
