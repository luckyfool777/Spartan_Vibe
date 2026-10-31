import { createApp } from './app.mjs';

const port = Number(process.env.API_PORT || 3001);
const app = await createApp();
app.server.on('error', error => {
  console.error(`Could not start Spartan Vibe API: ${error.message}`);
  process.exitCode = 1;
  app.close();
});
app.server.listen(port, '127.0.0.1', () => {
  console.log(`Spartan Vibe API: http://127.0.0.1:${port}`);
  console.log('Local development sample users: skye / hoang / jingfu / meron');
  console.log('Sample password: SpartanDemo2026! (development only)');
});

for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
  await app.close();
  process.exit(0);
});
