import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import { createShowcase } from '../server/showcase.mjs';

const app = await createShowcase();
let browser;

try {
  await new Promise((resolve, reject) => {
    app.server.once('error', reject);
    app.server.listen(0, '127.0.0.1', resolve);
  });
  const base = 'http://127.0.0.1:' + app.server.address().port;
  const get = path => fetch(base + path);
  assert.deepEqual(await (await get('/api/health')).json(), { ok: true, mode: 'showcase' });
  assert.deepEqual(await (await get('/api/session')).json(), { user: null, showcase: true });
  const publicData = await (await get('/api/browse')).json();
  assert.deepEqual(Object.keys(publicData).sort(), ['phalanxes', 'posts', 'ratingSubjects']);
  assert.equal(publicData.posts.find(post => post.id === 'sample-parking-poll').poll.totalVotes, 4);
  assert.equal(publicData.ratingSubjects.find(subject => subject.id === 'north-garage').ratingCount, 3);
  assert.ok(publicData.posts.every(post => !post.author.email && !post.author.username.startsWith('demo-')));
  assert.equal((await get('/api/state')).status, 404);
  assert.equal((await get('/api/moderation/reports')).status, 404);
  assert.equal((await get('/.env')).status, 404);
  assert.equal((await get('/server/app.mjs')).status, 404);
  assert.equal((await get('/assets/aistudio/image_21567bac.png')).status, 404);
  assert.equal((await get('/')).headers.get('x-robots-tag'), 'noindex, nofollow');
  for (const [method, path] of [
    ['POST', '/api/auth/login'],
    ['POST', '/api/auth/register'],
    ['POST', '/api/auth/forgot-password'],
    ['POST', '/api/uploads'],
    ['POST', '/api/posts'],
    ['PUT', '/api/posts/sample-parking-poll/poll-vote'],
    ['PUT', '/api/posts/showcase-north-garage/rating'],
    ['DELETE', '/api/posts/sample-parking-poll'],
  ]) {
    const response = await fetch(base + path, { method });
    assert.equal(response.status, 403, path);
    assert.equal((await response.json()).code, 'SHOWCASE_READ_ONLY');
  }
  assert.deepEqual(await (await get('/api/browse')).json(), publicData);

  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const selected = process.env.PLAYWRIGHT_CHROME;
  const browserOptions = selected
    ? ['chrome', '1', 'true'].includes(selected) ? { channel: 'chrome' } : { executablePath: selected }
    : process.platform === 'win32' && existsSync(chromePath) ? { channel: 'chrome' } : {};
  browser = await chromium.launch(browserOptions);
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base);
  await expect(page.getByText('Read-only course showcase', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /sign in|create post/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Rating rankings', exact: true }).click();
  await page.getByLabel('Ranking category').selectOption('sjsu_parking');
  await expect(page.getByText('1. North Garage', { exact: true })).toBeVisible();
  await expect(page.getByText('4.33/5 · 3 ratings', { exact: true })).toBeVisible();
  const fitsViewport = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  assert.ok(fitsViewport, 'The showcase rankings fit a phone viewport');
  await mkdir('test-results', { recursive: true });
  await page.screenshot({ path: 'test-results/showcase-rankings.png' });

  await page.goto(base + '/?post=sample-parking-poll');
  const post = page.getByRole('dialog', { name: 'Post details' });
  await expect(post.getByRole('heading', { name: 'How do you usually get to SJSU?', exact: true, level: 2 })).toBeVisible();
  await expect(post.getByText('50%', { exact: true })).toBeVisible();
  await expect(post.getByRole('radio', { name: /VTA or bus/ })).toBeDisabled();
  await expect(post.getByRole('button', { name: /sign in|cast vote|report/i })).toHaveCount(0);

  await page.goto(base + '/?account=verify&token=placeholder&view=login');
  await expect(page.getByText('Read-only course showcase', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Verify your email' })).toHaveCount(0);
  assert.deepEqual(errors, []);
  console.log('Showcase checks passed against the production build: sample data, mobile rankings, public topic links, and blocked write routes.');
} finally {
  await browser?.close();
  await app.close();
}
