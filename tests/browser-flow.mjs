/**
 * A real UI-to-SQLite smoke test. Every run gets its own temporary database,
 * random API/UI ports, and two isolated browser contexts. No user data is reset.
 * Run: npm run test:e2e
 * PLAYWRIGHT_CHROME=chrome selects installed Chrome; an executable path also works.
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect as playwrightExpect } from '@playwright/test';
import { createServer as createViteServer } from 'vite';
import { createApp } from '../server/app.mjs';

const expect = playwrightExpect.configure({ timeout: 10_000 });
const dataDir = await mkdtemp(join(tmpdir(), 'spartan-vibe-browser-'));
const errors = [];
let api;
let ui;
let browser;

function launchOptions() {
  const selected = process.env.PLAYWRIGHT_CHROME;
  if (selected) return ['chrome', '1', 'true'].includes(selected)
    ? { channel: 'chrome' }
    : { executablePath: selected };
  const windowsChrome = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'];
  return process.platform === 'win32' && windowsChrome.some(existsSync) ? { channel: 'chrome' } : {};
}

async function register(page, username, name) {
  const returnUrl = new URL(page.url());
  returnUrl.searchParams.delete('view');
  await expect(page.getByRole('button', { name: 'Forgot password?' })).toHaveCount(0);
  await page.getByRole('button', { name: 'New here? Create an account' }).click();
  await expect(page.getByLabel('Email', { exact: true })).toHaveCount(0);
  const usernameField = page.getByLabel('Username', { exact: true });
  await usernameField.fill('invalid@example.test');
  const password = page.getByLabel('Password', { exact: true });
  await password.fill('BrowserTest2026!');
  await page.getByRole('button', { name: 'Create Account', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Use 3–24 letters, numbers, or underscores for your username.');
  await expect(usernameField).toBeFocused();
  await usernameField.fill(username);
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show password', exact: true }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(password).toHaveValue('BrowserTest2026!');
  await page.getByRole('button', { name: 'Hide password', exact: true }).click();
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Create Account', exact: true }).click();
  await expect(page).toHaveURL(returnUrl.href);
  await expect(page.getByRole('button', { name: 'Create Post', exact: true }).first()).toBeVisible();
  assert.equal((await state(page)).user.email, undefined);
  const result = await page.request.patch('/api/profile', { data: { displayName: name } });
  assert.equal(result.status(), 200);
  await page.reload();
}

async function state(page) {
  const response = await page.request.get('/api/state');
  assert.equal(response.status(), 200, 'Authenticated browser can read its own server snapshot');
  return response.json();
}

async function noHorizontalOverflow(page, label) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  assert.ok(dimensions.content <= dimensions.viewport + 1,
    `${label}: document width ${dimensions.content}px exceeds ${dimensions.viewport}px viewport`);
}

try {
  api = await createApp({ dataDir, moderatorIds: ['demo-meron'], emailVerification: false });
  await new Promise((resolve, reject) => {
    api.server.once('error', reject);
    api.server.listen(0, '127.0.0.1', resolve);
  });
  const apiUrl = `http://127.0.0.1:${api.server.address().port}`;
  ui = await createViteServer({
    configFile: 'vite.config.ts',
    server: { port: 0, host: '127.0.0.1', allowedHosts: ['localhost'], proxy: { '/api': { target: apiUrl, changeOrigin: false } } },
  });
  await ui.listen();
  const baseURL = `http://127.0.0.1:${ui.httpServer.address().port}`;
  browser = await chromium.launch({ headless: true, ...launchOptions() });
  const contextA = await browser.newContext({ baseURL, locale: 'zh-CN', viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const contextB = await browser.newContext({ baseURL, locale: 'zh-CN', viewport: { width: 1280, height: 900 } });
  const [a, b] = await Promise.all([contextA.newPage(), contextB.newPage()]);
  for (const page of [a, b]) {
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', async dialog => { errors.push('Unexpected browser dialog: ' + dialog.type()); await dialog.dismiss(); });
    page.setDefaultTimeout(10_000);
  }
  await Promise.all([a.goto('/'), b.goto('/')]);
  assert.equal(await a.evaluate(() => navigator.language), 'zh-CN');
  const suffix = Date.now().toString(36);
  await expect(a.getByRole('heading', { name: 'Where do you study between classes?', exact: true })).toBeVisible();
  await a.getByRole('button', { name: 'Sign in', exact: true }).first().click();
  await register(a, `testa_${suffix}`, 'Campus Creator');
  await noHorizontalOverflow(a, 'Mobile feed');

  // Explicit interests belong to account A, independently of account B.
  await a.getByRole('button', { name: 'SJSU Hub', exact: true }).click();
  const parking = a.getByText('Parking', { exact: true }).locator('xpath=../../..');
  await parking.getByRole('button', { name: 'Follow', exact: true }).click();
  await expect(parking.getByRole('button', { name: 'Following', exact: true })).toBeVisible();
  assert.deepEqual((await state(a)).user.joinedPhalanxes, ['sjsu_parking']);

  // Publish first fails once at the network boundary. The UI must keep the draft.
  await a.getByRole('button', { name: 'Create Post', exact: true }).click();
  let create = a.getByRole('dialog', { name: 'New SJSU Post' });
  await create.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(create.getByRole('alert')).toHaveText('Post title is required.');
  await create.getByLabel('Post title', { exact: true }).fill('Discard this draft');
  await create.getByRole('button', { name: 'Cancel', exact: true }).click();
  await a.getByRole('button', { name: 'Create Post', exact: true }).click();
  await expect(create.getByLabel('Post title', { exact: true })).toHaveValue('');
  await create.getByRole('button', { name: 'Poll', exact: true }).click();
  const title = `Where should our team meet? ${suffix}`;
  const pollQuestion = 'Which location is best for our next meeting?';
  await create.getByLabel('Post title', { exact: true }).fill(title);
  await create.getByLabel('Poll question', { exact: true }).fill(pollQuestion);
  await create.getByLabel('Category', { exact: true }).selectOption('sjsu_parking');
  await create.getByLabel('Choice 1', { exact: true }).fill('MLK Library');
  await create.getByLabel('Choice 2', { exact: true }).fill('Student Union');
  await create.getByLabel('Post details', { exact: true }).fill('Choose a place for our next project meeting.');
  await a.route('**/api/posts', route => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Temporary test outage.' }) }), { times: 1 });
  await create.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(create.getByRole('alert')).toContainText('not published');
  await expect(create.getByLabel('Post title', { exact: true })).toHaveValue(title);
  await expect(create.getByLabel('Poll question', { exact: true })).toHaveValue(pollQuestion);
  assert.equal((await state(a)).posts.some(post => post.title === title), false, 'A failed publish must not invent a saved post');
  await noHorizontalOverflow(a, 'Mobile create poll');

  await create.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(create).toHaveCount(0);
  let detailA = a.getByRole('dialog', { name: 'Post details' });
  await expect(detailA.getByRole('heading', { name: title, exact: true, level: 2 })).toBeVisible();
  await expect(detailA.getByRole('heading', { name: pollQuestion, exact: true })).toBeVisible();
  const id = new URL(a.url()).searchParams.get('post');
  assert.ok(id, 'Publishing opens the newly saved post');
  await detailA.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(async () => (await state(a)).user.savedPostIds).toContain(id);
  await detailA.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(a.getByText('Link Copied! 💙💛', { exact: true })).toBeVisible();
  const shareURL = await a.evaluate(() => navigator.clipboard.readText());
  assert.equal(new URL(shareURL).searchParams.get('post'), id);

  // Account B registers from the actual shared link and must see the same post.
  await b.goto(shareURL);
  const guestDetail = b.getByRole('dialog', { name: 'Post details' });
  await expect(guestDetail.getByRole('heading', { name: title, exact: true, level: 2 })).toBeVisible();
  await expect(guestDetail.getByRole('radio', { name: /MLK Library/ })).toBeDisabled();
  await expect(guestDetail.getByLabel('Add a comment')).toHaveCount(0);
  await expect(guestDetail.getByRole('button', { name: 'Report post', exact: true })).toHaveCount(0);
  await guestDetail.getByRole('button', { name: 'Sign in to participate', exact: true }).click();
  await register(b, `testb_${suffix}`, 'Campus Voter');
  const detailB = b.getByRole('dialog', { name: 'Post details' });
  await expect(detailB.getByRole('heading', { name: title, exact: true, level: 2 })).toBeVisible();
  let snapshotB = await state(b);
  assert.deepEqual(snapshotB.user.savedPostIds, [], 'Bookmarks do not leak between accounts');
  assert.deepEqual(snapshotB.user.joinedPhalanxes, [], 'Interests do not leak between accounts');
  await detailB.getByRole('radio', { name: 'MLK Library', exact: true }).check();
  // A successful write must remain visible even if its follow-up refresh fails.
  await b.route('**/api/state', route => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Temporary refresh outage.' }) }), { times: 1 });
  await detailB.getByRole('button', { name: 'Cast Vote', exact: true }).click();
  await expect(detailB.getByText('Ballot Cast', { exact: true })).toBeVisible();
  await expect(detailB.getByRole('radio', { name: /MLK Library/ })).toBeChecked();
  await expect(b.getByRole('alert')).toContainText('Temporary refresh outage.');
  await detailB.getByRole('button', { name: 'Close post details', exact: true }).click();
  await b.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(b.getByRole('alert')).toHaveCount(0);
  await b.getByRole('heading', { name: title, exact: true, level: 2 }).click();
  await detailB.getByRole('radio', { name: /Student Union/ }).check();
  await detailB.getByRole('button', { name: 'Change Vote', exact: true }).click();
  await expect(detailB.getByText('Ballot Cast', { exact: true })).toBeVisible();
  snapshotB = await state(b);
  const votedPost = snapshotB.posts.find(post => post.id === id);
  assert.equal(votedPost.poll.totalVotes, 1, 'Changing a vote must keep exactly one ballot');
  assert.equal(votedPost.poll.options.find(option => option.text === 'MLK Library').votes, 0);
  assert.equal(votedPost.poll.options.find(option => option.text === 'Student Union').votes, 1);
  assert.equal(votedPost.poll.userVotedOptionId, votedPost.poll.options.find(option => option.text === 'Student Union').id);
  await detailB.getByLabel('Add a comment', { exact: true }).fill('Student Union works for me after class.');
  await detailB.getByRole('button', { name: 'Send comment', exact: true }).click();
  await expect(detailB.getByText('Student Union works for me after class.', { exact: true })).toBeVisible();
  await expect(detailB.getByLabel('Add a comment', { exact: true })).toHaveValue('');
  await detailB.getByRole('button', { name: 'Edit', exact: true }).click();
  await detailB.getByLabel('Edit comment', { exact: true }).fill('Student Union works for me after class.');
  await detailB.getByRole('button', { name: 'Save edit', exact: true }).click();
  await expect(detailB.getByLabel('Edit comment', { exact: true })).toHaveCount(0);
  await noHorizontalOverflow(b, 'Desktop post details');
  await mkdir('test-results', { recursive: true });
  await expect(b.getByText('Comment added', { exact: true })).toHaveCount(0);
  await b.screenshot({ path: 'test-results/desktop.png', animations: 'disabled' });

  // A refreshes persisted data, sees B's vote/comment, but has not voted itself.
  await a.reload();
  detailA = a.getByRole('dialog', { name: 'Post details' });
  await expect(detailA.getByText('Student Union works for me after class.', { exact: true })).toBeVisible();
  await expect(detailA.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
  const snapshotA = await state(a);
  const creatorPost = snapshotA.posts.find(post => post.id === id);
  assert.equal(creatorPost.poll.totalVotes, 1);
  assert.equal(creatorPost.poll.userVotedOptionId, undefined, 'B voting must not mark A as having voted');
  await expect(detailA.getByRole('radio', { name: 'Student Union', exact: true })).not.toBeChecked();
  assert.deepEqual(snapshotA.user.savedPostIds, [id]);
  assert.deepEqual(snapshotA.user.joinedPhalanxes, ['sjsu_parking']);
  await noHorizontalOverflow(a, 'Mobile post details');
  await a.screenshot({ path: 'test-results/mobile.png', animations: 'disabled' });

  // Filters are URL state: refresh and opening/closing a post preserve them.
  await detailA.getByRole('button', { name: 'Close post details', exact: true }).click();
  await a.getByRole('button', { name: /🚗.*Parking/ }).click();
  await a.getByRole('combobox', { name: 'Content type', exact: true }).selectOption('poll');
  await a.getByRole('button', { name: 'Most upvoted', exact: true }).click();
  const filteredURL = a.url();
  await a.reload();
  await expect(a.getByRole('combobox', { name: 'Content type', exact: true })).toHaveValue('poll');
  assert.equal(new URL(a.url()).searchParams.get('category'), 'sjsu_parking');
  assert.equal(new URL(a.url()).searchParams.get('sort'), 'top');
  await a.getByRole('heading', { name: title, exact: true, level: 2 }).click();
  await expect(a.getByRole('dialog', { name: 'Post details' })).toBeVisible();
  await a.getByRole('button', { name: 'Close post details', exact: true }).click();
  assert.equal(a.url(), filteredURL, 'Closing detail returns to the same feed filters');
  await noHorizontalOverflow(a, 'Mobile filtered feed');

  async function publishRating(page, topicTitle) {
    await page.getByRole('button', { name: 'Create Post', exact: true }).click();
    const modal = page.getByRole('dialog', { name: 'New SJSU Post' });
    await modal.getByRole('button', { name: 'Rating', exact: true }).click();
    await modal.getByLabel('Category', { exact: true }).selectOption('sjsu_parking');
    await modal.getByLabel('Rating subject', { exact: true }).selectOption('north-garage');
    await modal.getByLabel('Post title', { exact: true }).fill(topicTitle);
    await modal.getByRole('button', { name: 'Publish', exact: true }).click();
    const detail = page.getByRole('dialog', { name: 'Post details' });
    await expect(detail.getByRole('heading', { name: topicTitle, exact: true })).toBeVisible();
    return detail;
  }
  const firstRating = await publishRating(a, 'North Garage weekday experience');
  const firstRatingUrl = a.url();
  await firstRating.getByLabel('Rate this subject', { exact: true }).selectOption('3');
  await firstRating.getByRole('button', { name: 'Save rating', exact: true }).click();
  await expect(firstRating.getByText('3.00/5 · 1 rating', { exact: true })).toBeVisible();

  await b.getByRole('button', { name: 'Close post details', exact: true }).click();
  const secondRating = await publishRating(b, 'North Garage after class');
  const secondRatingUrl = b.url();
  await expect(secondRating.getByText('3.00/5 · 1 rating', { exact: true })).toBeVisible();
  await secondRating.getByLabel('Rate this subject', { exact: true }).selectOption('5');
  await secondRating.getByRole('button', { name: 'Save rating', exact: true }).click();
  await expect(secondRating.getByText('4.00/5 · 2 ratings', { exact: true })).toBeVisible();

  await a.goto(secondRatingUrl);
  await expect(firstRating.getByText('Your rating: 3/5', { exact: true })).toBeVisible();
  await firstRating.getByLabel('Rate this subject', { exact: true }).selectOption('4');
  await firstRating.getByRole('button', { name: 'Save rating', exact: true }).click();
  await expect(firstRating.getByText('4.50/5 · 2 ratings', { exact: true })).toBeVisible();
  await a.goto(firstRatingUrl);
  await expect(firstRating.getByText('4.50/5 · 2 ratings', { exact: true })).toBeVisible();
  await a.getByRole('button', { name: 'Close post details', exact: true }).click();
  await a.getByRole('button', { name: 'Rating rankings', exact: true }).click();
  await a.getByLabel('Ranking category').selectOption('sjsu_parking');
  await expect(a.getByText('1. North Garage', { exact: true })).toBeVisible();
  await expect(a.getByText('4.50/5 · 2 ratings', { exact: true })).toBeVisible();
  await expect(a.getByText(/South Garage/)).toHaveCount(0);
  await noHorizontalOverflow(a, 'Mobile rating rankings');
  await a.getByRole('button', { name: 'View topics', exact: true }).click();
  await expect(a.getByRole('heading', { name: 'North Garage weekday experience', exact: true })).toBeVisible();
  await expect(a.getByRole('heading', { name: 'North Garage after class', exact: true })).toBeVisible();

  const imageFile = 'public/assets/aistudio/image_b3b44c78.png';
  await a.getByRole('button', { name: 'Create Post', exact: true }).click();
  await create.getByLabel('Post title', { exact: true }).fill('Campus image attachment');
  await create.getByLabel('Post details', { exact: true }).fill('Original discussion description.');
  const [fileChooser] = await Promise.all([
    a.waitForEvent('filechooser'), create.getByRole('button', { name: 'Choose image', exact: true }).click(),
  ]);
  await fileChooser.setFiles(imageFile);
  await expect(create.getByAltText('Image preview')).toBeVisible();
  await create.getByRole('button', { name: 'Publish', exact: true }).click();
  const pictureDetail = a.getByRole('dialog', { name: 'Post details' });
  await expect(pictureDetail.getByAltText('Image attached to Campus image attachment')).toBeVisible();
  const pictureUrl = a.url();
  await b.goto(pictureUrl);
  const otherPicture = b.getByRole('dialog', { name: 'Post details' });
  await expect(otherPicture.getByAltText('Image attached to Campus image attachment')).toBeVisible();
  await expect(otherPicture.getByRole('button', { name: 'Edit post', exact: true })).toHaveCount(0);

  await pictureDetail.getByRole('button', { name: 'Edit post', exact: true }).click();
  const editor = a.getByRole('dialog', { name: 'Edit post', exact: true });
  await expect(editor.getByLabel('Post details')).toHaveValue('Original discussion description.');
  await editor.getByLabel('Post title').fill('Updated campus image');
  await editor.getByLabel('Category', { exact: true }).selectOption('sjsu_academics');
  await editor.getByLabel('Post details').fill('Edited campus discussion.');
  const pictureId = new URL(pictureUrl).searchParams.get('post');
  await a.route('**/api/posts/' + pictureId, route => route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Test outage"}' }), { times: 1 });
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(editor.getByRole('alert')).toContainText('Your edits are still here');
  await expect(editor.getByLabel('Post details')).toHaveValue('Edited campus discussion.');
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(editor).toHaveCount(0);
  await b.reload();
  await expect(otherPicture.getByRole('heading', { name: 'Updated campus image', exact: true })).toBeVisible();
  await expect(otherPicture.getByText('Edited campus discussion.', { exact: true })).toBeVisible();
  const savedImage = otherPicture.getByAltText('Image attached to Updated campus image');
  await expect(savedImage).toBeVisible();
  await expect.poll(() => savedImage.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);

  await pictureDetail.getByRole('button', { name: 'Close post details', exact: true }).click();
  await a.getByRole('button', { name: 'Profile', exact: true }).click();
  await a.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  await a.getByLabel('Profile photo (optional)', { exact: true }).setInputFiles(imageFile);
  await a.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(a.getByRole('region', { name: 'Your profile' }).getByAltText('Campus Creator profile photo')).toBeVisible();
  await b.reload();
  const avatarImage = otherPicture.getByAltText('Campus Creator profile photo');
  await expect(avatarImage).toBeVisible();
  await expect.poll(() => avatarImage.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);

  await b.getByRole('button', { name: 'Close post details', exact: true }).click();
  await b.getByRole('button', { name: 'Profile', exact: true }).click();
  await b.getByRole('button', { name: 'Close account', exact: true }).click();
  await expect(b.getByRole('button', { name: 'Confirm account closure' })).toBeVisible();
  await b.getByRole('button', { name: 'Confirm account closure' }).click();
  await expect(b.getByRole('button', { name: 'Sign in', exact: true }).first()).toBeVisible();
  await a.goto(filteredURL);
  await a.getByRole('heading', { name: title, exact: true, level: 2 }).click();
  await expect(a.getByRole('dialog').getByText('Deleted user', { exact: true })).toBeVisible();
  await expect(a.getByRole('dialog').getByText('Student Union works for me after class.', { exact: true })).toBeVisible();

  await a.getByRole('button', { name: 'Close post details', exact: true }).click();
  await a.getByRole('button', { name: 'Create Post', exact: true }).click();
  await create.getByRole('button', { name: 'Battle', exact: true }).click();
  await create.getByLabel('Post title', { exact: true }).fill('Study break battle');
  await create.getByLabel('Battle question', { exact: true }).fill('Which spot should host our break?');
  await create.getByLabel('Choice 1', { exact: true }).fill('Tower Lawn');
  await create.getByLabel('Choice 2', { exact: true }).fill('Student Union');
  await expect(create.getByRole('button', { name: 'Add Choice' })).toHaveCount(0);
  await create.getByRole('button', { name: 'Publish', exact: true }).click();
  const battleDetail = a.getByRole('dialog', { name: 'Post details' });
  await expect(battleDetail.getByText('Battle', { exact: true })).toBeVisible();
  await battleDetail.getByRole('radio', { name: 'Tower Lawn', exact: true }).check();
  await battleDetail.getByRole('button', { name: 'Cast Vote', exact: true }).click();
  await expect(battleDetail.getByText('Ballot Cast', { exact: true })).toBeVisible();
  await battleDetail.getByRole('button', { name: 'Close post details', exact: true }).click();
  await a.getByRole('combobox', { name: 'Content type' }).selectOption('battle');
  await expect(a.getByRole('heading', { name: 'Study break battle', exact: true })).toBeVisible();
  await expect(a.getByRole('heading', { name: title, exact: true })).toHaveCount(0);

  await a.getByRole('combobox', { name: 'Content type' }).selectOption('all');
  await a.getByRole('heading', { name: title, exact: true, level: 2 }).click();
  const reportDetail = a.getByRole('dialog', { name: 'Post details' });
  await reportDetail.getByRole('button', { name: 'Report comment by Deleted user' }).click();
  const reportForm = reportDetail.getByRole('form', { name: 'Report comment form' });
  await reportForm.getByLabel('Report details').fill('Confirm this test report appears only in the moderator queue.');
  await reportForm.getByRole('button', { name: 'Submit report' }).click();
  await expect(reportForm).toHaveCount(0);
  await expect(a.getByText('Report received', { exact: true })).toBeVisible();

  await b.getByRole('button', { name: 'Sign in', exact: true }).first().click();
  await b.getByLabel('Username', { exact: true }).fill('meron');
  await b.getByLabel('Password', { exact: true }).fill('SpartanDemo2026!');
  await b.getByRole('button', { name: 'Sign In to Spartan Vibe', exact: true }).click();
  await b.getByRole('button', { name: 'Moderation', exact: true }).click();
  const queueItem = b.getByRole('article').filter({ hasText: 'Student Union works for me after class.' });
  await expect(queueItem).toBeVisible();
  await queueItem.getByLabel('Private review note').fill('Internal browser test note');
  await queueItem.getByRole('button', { name: 'Hide content', exact: true }).click();
  const confirmHide = b.getByRole('dialog', { name: 'Hide reported content?' });
  await expect(confirmHide.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
  await b.keyboard.press('Escape');
  await expect(confirmHide).toHaveCount(0);
  await queueItem.getByRole('button', { name: 'Hide content', exact: true }).click();
  await confirmHide.getByRole('button', { name: 'Hide content', exact: true }).click();
  await expect(queueItem).toHaveCount(0);
  await b.getByRole('button', { name: 'Reviewed reports', exact: true }).click();
  await expect(b.getByText('Private note: Internal browser test note', { exact: true })).toBeVisible();
  await a.reload();
  await expect(reportDetail.getByText('Student Union works for me after class.', { exact: true })).toHaveCount(0);
  await expect(reportDetail.getByText(/Internal browser test note/)).toHaveCount(0);

  assert.deepEqual(errors, [], 'No browser JavaScript errors');
  console.log('Browser flow passed: guest links, polling, moderation, ratings, author editing, image attachments, profile photos, and mobile/desktop layouts.');
  console.log(`Isolated test database: ${dataDir}`);
} finally {
  await browser?.close();
  await ui?.close();
  await api?.close();
}
