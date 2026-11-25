import { createShowcase } from './showcase.mjs';

const port = Number(process.env.PORT || 3002);
const host = process.env.HOST || '127.0.0.1';
const app = await createShowcase();
app.server.on('error', async error => {
  console.error('Showcase could not start:', error.message);
  process.exitCode = 1;
  await app.close();
});
app.server.listen(port, host, () => console.log(`Read-only Spartan Vibe showcase on ${host}:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
  await app.close();
  process.exit(0);
});
