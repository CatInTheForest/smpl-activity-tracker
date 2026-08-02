import { createProfile, expect, readSavedFile, test } from './fixtures';

test.describe('onboarding with File System Access', () => {
  test('offers both ways to start', async ({ appPage }) => {
    await expect(appPage.getByRole('heading', { name: 'Activity Tracker' })).toBeVisible();
    await expect(appPage.getByRole('button', { name: 'Create new file' })).toBeVisible();
    await expect(appPage.getByRole('button', { name: 'Open existing file' })).toBeVisible();
  });

  test('creating a profile reaches the main screen and writes the file', async ({ appPage }) => {
    await createProfile(appPage, 'Alex');

    await expect(appPage.getByRole('heading', { name: 'Track your first activity' })).toBeVisible();
    await expect(appPage.getByText('activity-tracker.json')).toBeVisible();

    expect(await readSavedFile(appPage)).toMatchObject({
      profileName: 'Alex',
      schemaVersion: 1,
      activities: [],
    });
  });

  test('refuses to continue without a name', async ({ appPage }) => {
    await appPage.getByRole('button', { name: 'Create new file' }).click();
    await appPage.getByRole('button', { name: 'Continue' }).click();

    await expect(appPage.getByText('Please enter your name.')).toBeVisible();
    await expect(appPage.getByLabel('Your name')).toBeVisible();
  });

  test('Back returns to the starting choice', async ({ appPage }) => {
    await appPage.getByRole('button', { name: 'Create new file' }).click();
    await appPage.getByRole('button', { name: 'Back' }).click();

    await expect(appPage.getByRole('button', { name: 'Create new file' })).toBeVisible();
  });

  test('opening an existing file loads its contents', async ({ appPage }) => {
    await createProfile(appPage, 'Alex');
    await appPage.reload();
    await expect(appPage.getByRole('heading', { name: 'Track your first activity' })).toBeVisible();
  });

  test('logs nothing to the console', async ({ appPage, consoleErrors }) => {
    await createProfile(appPage);
    expect(consoleErrors).toEqual([]);
  });
});

test.describe('onboarding without File System Access', () => {
  test('explains that saving is manual and offers a file input', async ({ downloadPage }) => {
    await expect(downloadPage.getByText(/save your file manually/i)).toBeVisible();
    // A file input, not the native-picker button (which reports the exact name).
    await expect(downloadPage.getByLabel(/choose a file/i)).toHaveAttribute('type', 'file');
    await expect(
      downloadPage.getByRole('button', { name: 'Open existing file', exact: true }),
    ).toBeHidden();
  });

  test('creating a profile works without any file dialog', async ({ downloadPage }) => {
    await downloadPage.getByRole('button', { name: 'Create new file' }).click();
    await downloadPage.getByLabel('Your name').fill('Bo');
    await downloadPage.getByRole('button', { name: 'Continue' }).click();

    await expect(downloadPage.getByRole('heading', { name: 'Track your first activity' })).toBeVisible();
    await expect(downloadPage.getByText('Saved')).toBeVisible();
  });
});
