import { addActivity, createProfile, expect, seedFile, test } from './fixtures';

test.describe('appearance', () => {
  test('starts on the panel chassis and switches to the studio one', async ({ appPage }) => {
    await createProfile(appPage);

    const body = appPage.locator('body');
    const panelBackground = await body.evaluate((el) => getComputedStyle(el).backgroundColor);

    await appPage.getByRole('button', { name: 'Studio' }).click();

    const studioBackground = await body.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(studioBackground).not.toBe(panelBackground);
    await expect(appPage.locator('html')).toHaveAttribute('data-theme', 'studio');
  });

  test('remembers the chassis across a reload', async ({ appPage }) => {
    await createProfile(appPage);
    await appPage.getByRole('button', { name: 'Studio' }).click();

    await appPage.reload();

    await expect(appPage.locator('html')).toHaveAttribute('data-theme', 'studio');
    await expect(appPage.getByRole('button', { name: 'Studio' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('lights pads against the dark chassis too', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });

    const emptyCell = appPage.getByRole('button', { name: /no time logged/ }).first();
    const padColor = () => emptyCell.evaluate((el) => getComputedStyle(el).backgroundColor);
    const onPanel = await padColor();

    await appPage.getByRole('button', { name: 'Studio' }).click();

    // Polled rather than read once: a single snapshot can beat the repaint.
    await expect.poll(padColor).not.toBe(onPanel);
  });

  test('the theme is a preference, so it never dirties the file', async ({ appPage }) => {
    await createProfile(appPage);
    await appPage.getByRole('button', { name: 'Studio' }).click();

    await expect(appPage.getByText('Unsaved changes')).toBeHidden();
  });
});

test.describe('switching files', () => {
  const otherFile = JSON.stringify({
    profileName: 'Bo',
    schemaVersion: 1,
    activities: [
      {
        id: 'b1',
        title: 'Bouldering',
        targetMinutesPerDay: 45,
        color: '#2f7da8',
        createdAt: '2026-01-01T00:00:00.000Z',
        generalNotes: '',
        entries: [],
      },
    ],
  });

  test('opens a different file from the main screen', async ({ appPage }) => {
    await createProfile(appPage, 'Alex');
    await addActivity(appPage, { title: 'Guitar' });
    await expect(appPage.getByRole('button', { name: 'Guitar', exact: true })).toBeVisible();

    await seedFile(appPage, 'other.json', otherFile);
    await appPage.getByRole('button', { name: 'Open another file' }).click();

    await expect(appPage.getByRole('button', { name: 'Bouldering', exact: true })).toBeVisible();
    await expect(appPage.getByRole('button', { name: 'Guitar', exact: true })).toBeHidden();
    await expect(appPage.getByText('other.json')).toBeVisible();
  });

  test('refuses to load a broken file and keeps the current one', async ({ appPage }) => {
    await createProfile(appPage, 'Alex');
    await addActivity(appPage, { title: 'Guitar' });

    await seedFile(appPage, 'broken.json', '{ not json');
    await appPage.getByRole('button', { name: 'Open another file' }).click();

    await expect(appPage.locator('.field-error')).toContainText(/not valid JSON/i);
    await expect(appPage.getByRole('button', { name: 'Guitar', exact: true })).toBeVisible();
  });

  test('warns before discarding unsaved work when there is no autosave', async ({
    downloadPage,
  }) => {
    await downloadPage.getByRole('button', { name: 'Create new file' }).click();
    await downloadPage.getByLabel('Your name').fill('Bo');
    await downloadPage.getByRole('button', { name: 'Continue' }).click();

    await downloadPage.getByRole('button', { name: 'Add your first activity' }).click();
    const dialog = downloadPage.getByRole('dialog', { name: 'Add activity' });
    await dialog.getByLabel('Title of your activity').fill('Guitar');
    await dialog.getByRole('button', { name: 'Add activity', exact: true }).click();
    await expect(downloadPage.getByText('Unsaved changes')).toBeVisible();

    await downloadPage.getByRole('button', { name: 'Open another file' }).click();

    await expect(downloadPage.getByText(/discards them/i)).toBeVisible();
    await downloadPage.getByRole('button', { name: 'Cancel' }).click();
    await expect(downloadPage.getByRole('button', { name: 'Guitar', exact: true })).toBeVisible();
  });
});
