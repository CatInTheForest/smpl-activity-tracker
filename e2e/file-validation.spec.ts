import { addActivity, createProfile, expect, seedFile, test } from './fixtures';

/**
 * The JSON file is user-editable, so it is untrusted input. A bad file must be
 * refused with a readable reason, never silently half-loaded.
 */

function validFile(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    profileName: 'Alex',
    schemaVersion: 1,
    activities: [
      {
        id: 'a1',
        title: 'Guitar',
        targetMinutesPerDay: 60,
        color: '#40c463',
        createdAt: '2026-01-01T00:00:00.000Z',
        generalNotes: '',
        entries: [{ id: 'e1', date: '2026-01-05', minutes: 45 }],
      },
    ],
    ...overrides,
  });
}

async function openSeeded(page: import('@playwright/test').Page, contents: string) {
  await seedFile(page, 'probe.json', contents);
  await page.getByRole('button', { name: 'Open existing file' }).click();
}

test('accepts a well-formed file', async ({ appPage }) => {
  await openSeeded(appPage, validFile());

  await expect(appPage.getByRole('heading', { name: 'Your activities' })).toBeVisible();
  await expect(appPage.getByRole('button', { name: 'Guitar', exact: true })).toBeVisible();
});

test('refuses a file from a newer version instead of downgrading it', async ({ appPage }) => {
  await openSeeded(appPage, validFile({ schemaVersion: 99 }));

  await expect(appPage.locator('.field-error')).toContainText(/newer version/i);
  await expect(appPage.getByRole('heading', { name: 'Your activities' })).toBeHidden();
});

test('refuses malformed JSON', async ({ appPage }) => {
  await openSeeded(appPage, '{ "profileName": "Alex", ');

  await expect(appPage.locator('.field-error')).toContainText(/not valid JSON/i);
});

test('refuses JSON that is not an Activity Tracker file', async ({ appPage }) => {
  await openSeeded(appPage, JSON.stringify({ hello: 'world' }));

  await expect(appPage.locator('.field-error')).toContainText(/not a valid Activity Tracker file/i);
});

test('refuses a duration longer than a day', async ({ appPage }) => {
  await openSeeded(
    appPage,
    validFile({
      activities: [
        {
          id: 'a1',
          title: 'Guitar',
          targetMinutesPerDay: 60,
          color: '#40c463',
          createdAt: '2026-01-01T00:00:00.000Z',
          generalNotes: '',
          entries: [{ id: 'e1', date: '2026-01-05', minutes: 999999 }],
        },
      ],
    }),
  );

  await expect(appPage.locator('.field-error')).toContainText(/minutes/i);
});

test('refuses a color that is not a plain hex value', async ({ appPage }) => {
  await openSeeded(
    appPage,
    validFile({
      activities: [
        {
          id: 'a1',
          title: 'Guitar',
          targetMinutesPerDay: 60,
          color: 'red;background:url(http://evil.test/x)',
          createdAt: '2026-01-01T00:00:00.000Z',
          generalNotes: '',
          entries: [],
        },
      ],
    }),
  );

  await expect(appPage.locator('.field-error')).toContainText(/#RRGGBB/);
});

test('a __proto__ key in the file cannot pollute Object.prototype', async ({ appPage }) => {
  await openSeeded(
    appPage,
    '{"profileName":"Alex","schemaVersion":1,"activities":[],"__proto__":{"polluted":"yes"}}',
  );

  // The file is valid but has no activities, so the empty state takes over.
  await expect(appPage.getByRole('heading', { name: 'Track your first activity' })).toBeVisible();
  expect(
    await appPage.evaluate(() => ({} as Record<string, unknown>).polluted),
  ).toBeUndefined();
});

test('markup in stored text renders as text, not as HTML', async ({ appPage }) => {
  const payload = '<img src=x onerror="window.__xss=1">';
  await openSeeded(
    appPage,
    validFile({
      activities: [
        {
          id: 'a1',
          title: payload,
          targetMinutesPerDay: 60,
          color: '#40c463',
          createdAt: '2026-01-01T00:00:00.000Z',
          generalNotes: payload,
          entries: [{ id: 'e1', date: '2026-01-05', minutes: 30, note: payload }],
        },
      ],
    }),
  );

  await expect(appPage.getByRole('button', { name: payload, exact: true })).toBeVisible();
  expect(await appPage.locator('img').count()).toBe(0);
  expect(
    await appPage.evaluate(() => (window as unknown as Record<string, unknown>).__xss),
  ).toBeUndefined();
});

test('markup typed into a form is also inert', async ({ appPage }) => {
  await createProfile(appPage);
  await addActivity(appPage, { title: '<img src=x onerror="window.__xss=1">' });

  expect(await appPage.locator('img').count()).toBe(0);
  expect(
    await appPage.evaluate(() => (window as unknown as Record<string, unknown>).__xss),
  ).toBeUndefined();
});

test('the production build blocks all outbound network access', async ({ appPage }) => {
  const blocked = await appPage.evaluate(async () => {
    try {
      await fetch('https://example.com/probe');
      return false;
    } catch {
      return true;
    }
  });

  expect(blocked).toBe(true);
});
