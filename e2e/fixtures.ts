import { test as base, expect, type Page } from '@playwright/test';

/**
 * The one thing no automated test can drive is the operating system's file
 * dialog. Everything behind it — permission checks, reading, validating,
 * writing, remembering the handle in IndexedDB — is real application code and
 * must stay under test.
 *
 * So we replace only the dialog: `showSaveFilePicker` / `showOpenFilePicker`
 * return handles backed by the Origin Private File System. Those are genuine
 * FileSystemFileHandle objects, so the adapter reads and writes real files and
 * the handle really does survive a reload in IndexedDB.
 */
async function installOpfsPickers(page: Page, fileName = 'activity-tracker.json') {
  await page.addInitScript((name: string) => {
    const getHandle = async () => {
      const root = await navigator.storage.getDirectory();
      return root.getFileHandle(name, { create: true });
    };

    Object.assign(window, {
      showSaveFilePicker: async () => getHandle(),
      showOpenFilePicker: async () => [await getHandle()],
      // Lets a test point the "open" dialog at a different, pre-seeded file.
      __useFile: async (other: string) => {
        const root = await navigator.storage.getDirectory();
        const handle = await root.getFileHandle(other, { create: true });
        Object.assign(window, { showOpenFilePicker: async () => [handle] });
      },
    });
  }, fileName);
}

/** Simulates Firefox and Safari, which have no writable file handles at all. */
async function removePickers(page: Page) {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'showSaveFilePicker');
    Reflect.deleteProperty(window, 'showOpenFilePicker');
  });
}

/** Fails the test if the app logged anything to console.error. */
function failOnConsoleErrors(page: Page, sink: string[]) {
  page.on('console', (message) => {
    if (message.type() === 'error') sink.push(message.text());
  });
  page.on('pageerror', (error) => sink.push(`pageerror: ${error.message}`));
}

interface Fixtures {
  /** App with a working file picker, i.e. the Chrome/Edge experience. */
  appPage: Page;
  /** App without File System Access, i.e. the Firefox/Safari experience. */
  downloadPage: Page;
  consoleErrors: string[];
}

export const test = base.extend<Fixtures>({
  consoleErrors: async ({}, use) => {
    await use([]);
  },

  appPage: async ({ page, consoleErrors }, use) => {
    failOnConsoleErrors(page, consoleErrors);
    await installOpfsPickers(page);
    await page.goto('/');
    await use(page);
  },

  downloadPage: async ({ page, consoleErrors }, use) => {
    failOnConsoleErrors(page, consoleErrors);
    await removePickers(page);
    await page.goto('/');
    await use(page);
  },
});

export { expect };

/** Local YYYY-MM-DD, matching how the app derives dates. */
export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Walks onboarding to a usable profile, which lands on the empty state. */
export async function createProfile(page: Page, name = 'Alex') {
  await page.getByRole('button', { name: 'Create new file' }).click();
  await page.getByLabel('Your name').fill(name);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Track your first activity' })).toBeVisible();
}

export async function addActivity(
  page: Page,
  { title, hours = '1', minutes = '0' }: { title: string; hours?: string; minutes?: string },
) {
  // The empty state offers one big invitation; afterwards it is the list's "+".
  const invitation = page.getByRole('button', { name: 'Add your first activity' });
  const listButton = page.getByRole('button', { name: 'Add activity' });
  await ((await invitation.count()) > 0 ? invitation : listButton).click();
  const dialog = page.getByRole('dialog', { name: 'Add activity' });
  await dialog.getByLabel('Title of your activity').fill(title);
  await dialog.getByLabel('Hours').fill(hours);
  await dialog.getByLabel('Minutes', { exact: true }).fill(minutes);
  await dialog.getByRole('button', { name: 'Add activity', exact: true }).click();
  await expect(dialog).toBeHidden();
}

export async function logSession(
  page: Page,
  { hours = '0', minutes, note }: { hours?: string; minutes: string; note?: string },
) {
  await page.getByRole('button', { name: 'Log time' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log session' });
  await dialog.getByLabel('Hours').fill(hours);
  await dialog.getByLabel('Minutes spent').fill(minutes);
  if (note) await dialog.getByLabel('Notes').fill(note);
  await dialog.getByRole('button', { name: 'Add session' }).click();
  await expect(dialog).toBeHidden();
}

/** Notes read as formatted text until the edit button reveals the editor. */
export async function setGeneralNotes(page: Page, text: string) {
  await page.getByRole('button', { name: 'Edit notes' }).click();
  await page.getByLabel('General notes for the activity').fill(text);
  await page.getByRole('button', { name: 'Done' }).click();
}

/** Reads the JSON the app actually wrote, straight out of OPFS. */
export async function readSavedFile(page: Page, fileName = 'activity-tracker.json') {
  return page.evaluate(async (name: string) => {
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle(name);
    return JSON.parse(await (await handle.getFile()).text());
  }, fileName);
}

/** Writes a file to OPFS and points the open dialog at it. */
export async function seedFile(page: Page, fileName: string, contents: string) {
  await page.evaluate(
    async ([name, text]: [string, string]) => {
      const root = await navigator.storage.getDirectory();
      const handle = await root.getFileHandle(name, { create: true });
      const writable = await handle.createWritable();
      await writable.write(text);
      await writable.close();
      await (window as unknown as { __useFile: (n: string) => Promise<void> }).__useFile(name);
    },
    [fileName, contents] as [string, string],
  );
}
