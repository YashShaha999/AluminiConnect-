import './config/env.js';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';
import { bootstrapAdminFromEnv } from './services/adminBootstrap.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  await connectDB();
  await User.syncIndexes();

  const bootstrapRes = await bootstrapAdminFromEnv();
  if (bootstrapRes.bootstrapped) {
    console.log(`Bootstrapped initial Institute Admin: ${bootstrapRes.email}`);
  }

  const app = createApp();
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`AluminiConnect Express & MongoDB API running at http://127.0.0.1:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AluminiConnect backend:', err);
  process.exit(1);
});
