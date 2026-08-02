import {
  addActivity,
  createProfile,
  expect,
  logSession,
  readSavedFile,
  setGeneralNotes,
  test,
  todayIso,
} from './fixtures';

const TODAY = todayIso();

/** The chart cell for a given day, addressed by its accessible description. */
function cell(page: import('@playwright/test').Page, date = TODAY) {
  return page.getByRole('button', { name: new RegExp(`^${date}`) });
}

test.describe('activities', () => {
  test('adding an activity selects it and shows its chart', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Reading python book' });

    await expect(appPage.getByLabel('Activity chart for Reading python book')).toBeVisible();
    await expect(appPage.getByText('0 active days in')).toBeVisible();
    await expect(appPage.getByText('Daily goal: 1h')).toBeVisible();
  });

  test('switching between activities swaps chart and notes', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });
    await setGeneralNotes(appPage, 'Practice scales');
    await addActivity(appPage, { title: 'Spanish', hours: '0', minutes: '30' });
    await setGeneralNotes(appPage, 'Duolingo');

    await appPage.getByRole('button', { name: 'Guitar', exact: true }).click();
    await expect(appPage.getByLabel('Activity chart for Guitar')).toBeVisible();
    await expect(appPage.getByText('Practice scales')).toBeVisible();

    await appPage.getByRole('button', { name: 'Spanish', exact: true }).click();
    await expect(appPage.getByText('Duolingo')).toBeVisible();
  });

  test('editing an activity renames it and keeps its logged time', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });
    await logSession(appPage, { minutes: '30' });

    await appPage.getByRole('button', { name: 'Edit Guitar' }).click();
    const dialog = appPage.getByRole('dialog', { name: 'Edit activity' });
    await dialog.getByLabel('Title of your activity').fill('Classical guitar');
    await dialog.getByRole('button', { name: 'Save changes' }).click();

    await expect(appPage.getByRole('button', { name: 'Classical guitar', exact: true })).toBeVisible();
    await expect(cell(appPage)).toHaveAttribute('title', `${TODAY}: 30m of 1h goal`);
  });

  test('raising the goal re-shades history because intensity is never stored', async ({
    appPage,
  }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });
    await logSession(appPage, { minutes: '30' });

    const atOneHour = await cell(appPage).evaluate((el) => getComputedStyle(el).backgroundColor);

    await appPage.getByRole('button', { name: 'Edit Guitar' }).click();
    const dialog = appPage.getByRole('dialog', { name: 'Edit activity' });
    await dialog.getByLabel('Hours').fill('3');
    await dialog.getByRole('button', { name: 'Save changes' }).click();

    await expect(cell(appPage)).toHaveAttribute('title', `${TODAY}: 30m of 3h goal`);
    const atThreeHours = await cell(appPage).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(atThreeHours).not.toBe(atOneHour);
  });

  test('deleting an activity needs confirmation and can be cancelled', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });

    await appPage.getByRole('button', { name: 'Edit Guitar' }).click();
    await appPage.getByRole('button', { name: 'Delete', exact: true }).click();
    await appPage.getByRole('button', { name: 'Cancel' }).click();
    await expect(appPage.getByRole('dialog', { name: 'Edit activity' })).toBeVisible();

    await appPage.getByRole('button', { name: 'Delete', exact: true }).click();
    await appPage.getByRole('button', { name: 'Delete activity' }).click();

    await expect(appPage.getByRole('heading', { name: 'Track your first activity' })).toBeVisible();
  });

  test('rejects an empty title and an impossible goal', async ({ appPage }) => {
    await createProfile(appPage);
    await appPage.getByRole('button', { name: 'Add your first activity' }).click();
    const dialog = appPage.getByRole('dialog', { name: 'Add activity' });

    await dialog.getByRole('button', { name: 'Add activity', exact: true }).click();
    await expect(dialog.getByText('Title is required.')).toBeVisible();

    await dialog.getByLabel('Title of your activity').fill('Guitar');
    await dialog.getByLabel('Hours').fill('25');
    await dialog.getByRole('button', { name: 'Add activity', exact: true }).click();
    await expect(dialog.getByText(/cannot exceed 24 hours/)).toBeVisible();

    await dialog.getByLabel('Hours').fill('0');
    await dialog.getByLabel('Minutes', { exact: true }).fill('0');
    await dialog.getByRole('button', { name: 'Add activity', exact: true }).click();
    await expect(dialog.getByText(/Set a daily goal/)).toBeVisible();
  });
});

test.describe('logging time', () => {
  test('sums several sessions in a day and fills the cell at the goal', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });

    await logSession(appPage, { minutes: '30', note: 'Morning' });
    await expect(cell(appPage)).toHaveAttribute('title', `${TODAY}: 30m of 1h goal`);

    await logSession(appPage, { minutes: '45', note: 'Evening' });
    await expect(cell(appPage)).toHaveAttribute('title', `${TODAY}: 1h 15m of 1h goal`);

    await expect(appPage.getByText('1 active day in')).toBeVisible();
    // Level 4 is the pure activity color.
    await expect(cell(appPage)).toHaveCSS('background-color', 'rgb(78, 154, 81)');
  });

  test('shows every session for a day, with its notes', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });
    await logSession(appPage, { minutes: '30', note: 'Morning' });
    await logSession(appPage, { minutes: '45', note: 'Evening' });

    await cell(appPage).click();

    const dialog = appPage.getByRole('dialog', { name: TODAY });
    await expect(dialog.getByText('1h 15m of 1h goal (125%)')).toBeVisible();
    await expect(dialog.getByRole('listitem')).toHaveCount(2);
    await expect(dialog.getByText('Morning')).toBeVisible();
    await expect(dialog.getByText('Evening')).toBeVisible();
  });

  test('edits a session from the day popup', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });
    await logSession(appPage, { minutes: '30' });

    await cell(appPage).click();
    await appPage.getByRole('button', { name: /^Edit session/ }).click();

    const meter = appPage.getByRole('dialog', { name: 'Log session' });
    await meter.getByLabel('Minutes spent').fill('50');
    await meter.getByRole('button', { name: 'Save session' }).click();

    await expect(cell(appPage)).toHaveAttribute('title', `${TODAY}: 50m of 1h goal`);
  });

  test('deletes a session after confirmation', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });
    await logSession(appPage, { minutes: '30' });

    await cell(appPage).click();
    await appPage.getByRole('button', { name: /^Delete session/ }).click();
    await appPage.getByRole('button', { name: 'Delete', exact: true }).click();

    await expect(cell(appPage)).toHaveAttribute('title', `${TODAY}: no time logged`);
    await expect(appPage.getByText('0 active days in')).toBeVisible();
  });

  test('adding a session from a day popup prefills that date', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });

    await cell(appPage).click();
    await appPage.getByRole('button', { name: 'Add session' }).click();

    await expect(appPage.getByLabel('Date', { exact: true })).toHaveValue(TODAY);
  });

  test('refuses a future date and a zero duration', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });

    await appPage.getByRole('button', { name: 'Log time' }).click();
    const dialog = appPage.getByRole('dialog', { name: 'Log session' });

    await dialog.getByRole('button', { name: 'Add session' }).click();
    await expect(dialog.getByText(/how long the session lasted/)).toBeVisible();

    await dialog.getByLabel('Minutes spent').fill('30');
    await dialog.getByLabel('Date', { exact: true }).fill(`${new Date().getFullYear() + 1}-01-01`);
    await dialog.getByRole('button', { name: 'Add session' }).click();
    await expect(dialog.getByText(/cannot log time in the future/)).toBeVisible();
  });

  test('caps the date input at today', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });
    await appPage.getByRole('button', { name: 'Log time' }).click();

    await expect(appPage.getByLabel('Date', { exact: true })).toHaveAttribute('max', TODAY);
  });
});

test.describe('the chart itself', () => {
  test('renders one cell per day and labels every month', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });

    const year = new Date().getFullYear();
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    await expect(appPage.getByRole('button', { name: new RegExp(`^${year}-`) })).toHaveCount(
      isLeap ? 366 : 365,
    );

    for (const month of ['Jan', 'Jun', 'Dec']) {
      await expect(appPage.getByText(month, { exact: true })).toBeVisible();
    }
  });

  test('aligns weekday labels with the grid rows', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });

    const offsets = await appPage.evaluate(() => {
      const round = (el: Element) => Math.round(el.getBoundingClientRect().top);
      const labels = [...document.querySelectorAll('.chart-weekday')].map(round);
      const firstColumn = [...document.querySelector('.chart-grid')!.children]
        .slice(0, 7)
        .map(round);
      return { labels, firstColumn };
    });

    expect(offsets.labels).toEqual(offsets.firstColumn);
  });

  test('navigates years within the available range only', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });

    const year = new Date().getFullYear();
    await expect(appPage.getByRole('button', { name: 'Next year' })).toBeDisabled();
    await expect(appPage.getByRole('button', { name: 'Previous year' })).toBeDisabled();

    await logSession(appPage, { minutes: '30' });
    await expect(appPage.getByText(`${year}`, { exact: true })).toBeVisible();
  });
});

test.describe('notes', () => {
  test('persists general notes to the file', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });
    await setGeneralNotes(appPage, '1. Buy a book\n2. Chapter one');

    await expect
      .poll(async () => {
        const data = await readSavedFile(appPage);
        return data.activities[0]?.generalNotes;
      })
      .toBe('1. Buy a book\n2. Chapter one');
  });

  test('shows formatting while reading and the markers while editing', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });
    await setGeneralNotes(appPage, 'read **chapter one** and *relax*');

    await expect(appPage.locator('.notes-view strong')).toHaveText('chapter one');
    await expect(appPage.locator('.notes-view em')).toHaveText('relax');

    // The file keeps the plain markers, so it stays readable in any editor.
    await expect
      .poll(async () => (await readSavedFile(appPage)).activities[0]?.generalNotes)
      .toBe('read **chapter one** and *relax*');

    await appPage.getByRole('button', { name: 'Edit notes' }).click();
    await expect(appPage.getByLabel('General notes for the activity')).toHaveValue(
      'read **chapter one** and *relax*',
    );
  });

  test('the toolbar wraps the selected words', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });

    await appPage.getByRole('button', { name: 'Edit notes' }).click();
    const editor = appPage.getByLabel('General notes for the activity');
    await editor.fill('read chapter one');
    await editor.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(5, 16));

    await appPage.getByRole('button', { name: 'Bold' }).click();

    await expect(editor).toHaveValue('read **chapter one**');
  });

  test('a session note is formatted in the day popup', async ({ appPage }) => {
    await createProfile(appPage);
    await addActivity(appPage, { title: 'Guitar' });
    await logSession(appPage, { minutes: '30', note: 'felt **great** today' });

    await appPage.getByRole('button', { name: new RegExp(`^${TODAY}`) }).click();

    const dialog = appPage.getByRole('dialog', { name: TODAY });
    await expect(dialog.locator('strong')).toHaveText('great');
  });
});

test.describe('what reaches the file', () => {
  test('stores minutes, notes and colors exactly as shown', async ({ appPage }) => {
    await createProfile(appPage, 'Alex');
    await addActivity(appPage, { title: 'Guitar', hours: '1', minutes: '30' });
    await logSession(appPage, { hours: '1', minutes: '15', note: 'Long one' });

    await expect
      .poll(async () => (await readSavedFile(appPage)).activities[0]?.entries?.length)
      .toBe(1);

    const data = await readSavedFile(appPage);
    expect(data.profileName).toBe('Alex');
    expect(data.schemaVersion).toBe(1);
    expect(data.activities[0]).toMatchObject({
      title: 'Guitar',
      targetMinutesPerDay: 90,
      color: expect.stringMatching(/^#[0-9a-f]{6}$/),
    });
    expect(data.activities[0].entries[0]).toMatchObject({
      date: TODAY,
      minutes: 75,
      note: 'Long one',
    });
    // Intensity is derived, never persisted.
    expect(JSON.stringify(data)).not.toContain('level');
  });
});
