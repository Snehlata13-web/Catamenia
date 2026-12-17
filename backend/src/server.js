import { createApp } from './app.js';
import { env } from './config/env.js';
import { closeDatabase, initDatabase } from './db/index.js';

await initDatabase();

const server = createApp().listen(env.PORT, '0.0.0.0', () => {
  console.log(`Catamenia API listening on http://localhost:${env.PORT}`);
  if (!env.AI_ENABLED) console.warn('AI_ENABLED is off: plans use rule-based coaching (Bedrock needs AWS credentials).');
  if (!env.MENU_SCAN_BUCKET) console.warn('MENU_SCAN_BUCKET is not set: menu photo scanning is off.');
});

function shutdown(signal) {
  console.log(`${signal} received, shutting down...`);
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
