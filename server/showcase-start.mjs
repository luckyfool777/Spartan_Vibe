import { createCourseDemo, createShowcase } from './showcase.mjs';

const interactive = process.argv.includes('--interactive');
const port = Number(process.env.PORT || (interactive ? 3003 : 3002));
const host = process.env.HOST || '127.0.0.1';
const appUrl = process.env.RENDER_EXTERNAL_URL || `http://localhost:${port}/`;
const app = interactive ? await createCourseDemo(appUrl, process.env.SPARTAN_VIBE_REDIRECT_ORIGIN) : await createShowcase();
app.server.on('error', async error => {
  console.error('Showcase could not start:', error.message);
  process.exitCode = 1;
  await app.close();
});
app.server.listen(port, host, () => console.log(`Spartan Vibe ${interactive ? 'interactive course demo' : 'read-only showcase'} on ${host}:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
  await app.close();
  process.exit(0);
});
