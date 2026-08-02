import { addActivity, createProfile, expect, logSession, readSavedFile, test, todayIso } from './fixtures';

const TODAY = todayIso();

test.describe('coming back later', () => {
  test('a reload restores the file without asking anything', async ({ appPage }) => {
    await createProfile(appPage, 'Alex');
    await addActivity(appPage, { title: 'Guitar' });
    await logSession(appPage, { minutes: '30', note: 'Warm-up' });

    // Let the debounced autosave land before reloading.
    await expect
      .poll(async () => (await readSavedFile(appPage)).activities[0]?.entries?.length)
      .toBe(1);

    await appPage.reload();

    await expect(appPage.getByRole('heading', { name: 'Your activities' })).toBeVisible();
    await expect(appPage.getByRole('button', { name: 'Guitar', exact: true })).toBeVisible();
    await expect(
      appPage.getByRole('button', { name: new RegExp(`^${TODAY}`) }),
    ).toHaveAttribute('title', `${TODAY}: 30m of 1h goal`);
  });

  test('losing the remembered handle sends the user back to onboarding', async ({ appPage }) => {
    await createProfile(appPage, 'Alex');

    // Cookies cleared, IndexedDB gone: the app must start over cleanly.
    await appPage.evaluate(() => indexedDB.deleteDatabase('keyval-store'));
    await appPage.reload();

    await expect(appPage.getByRole('button', { name: 'Create new file' })).toBeVisible();
  });

  test('a file deleted behind the app is not treated as data loss', async ({ appPage }) => {
    await createProfile(appPage, 'Alex');

    await appPage.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      await root.removeEntry('activity-tracker.json');
    });
    await appPage.reload();

    await expect(appPage.getByRole('button', { name: 'Create new file' })).toBeVisible();
  });

  test('autosave writes each change without any button press', async ({ appPage }) => {
    await createProfile(appPage, 'Alex');
    await expect(appPage.getByText('Changes are saved automatically')).toBeVisible();

    await addActivity(appPage, { title: 'Guitar' });
    await expect
      .poll(async () => (await readSavedFile(appPage)).activities.length)
      .toBe(1);

    await addActivity(appPage, { title: 'Spanish' });
    await expect
      .poll(async () => (await readSavedFile(appPage)).activities.length)
      .toBe(2);
  });
});

test.describe('browsers without writable files', () => {
  test('keeps a cache and offers to continue from it', async ({ downloadPage }) => {
    await downloadPage.getByRole('button', { name: 'Create new file' }).click();
    await downloadPage.getByLabel('Your name').fill('Bo');
    await downloadPage.getByRole('button', { name: 'Continue' }).click();
    await expect(downloadPage.getByRole('heading', { name: 'Track your first activity' })).toBeVisible();

    await downloadPage.reload();

    await expect(downloadPage.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await downloadPage.getByRole('button', { name: 'Continue with saved copy' }).click();
    await expect(downloadPage.getByRole('heading', { name: 'Track your first activity' })).toBeVisible();
  });

  test('saving is manual and downloads the file', async ({ downloadPage }) => {
    await downloadPage.getByRole('button', { name: 'Create new file' }).click();
    await downloadPage.getByLabel('Your name').fill('Bo');
    await downloadPage.getByRole('button', { name: 'Continue' }).click();

    const saveButton = downloadPage.getByRole('button', { name: 'Save file' });
    await expect(saveButton).toBeDisabled();

    await downloadPage.getByRole('button', { name: 'Add your first activity' }).click();
    const dialog = downloadPage.getByRole('dialog', { name: 'Add activity' });
    await dialog.getByLabel('Title of your activity').fill('Guitar');
    await dialog.getByRole('button', { name: 'Add activity', exact: true }).click();

    await expect(downloadPage.getByText('Unsaved changes')).toBeVisible();
    await expect(saveButton).toBeEnabled();

    const download = downloadPage.waitForEvent('download');
    await saveButton.click();
    expect((await download).suggestedFilename()).toBe('activity-tracker.json');
    await expect(downloadPage.getByText('Saved', { exact: true })).toBeVisible();
  });
});
