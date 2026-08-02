import { expect, test } from './fixtures';

/**
 * What the user sees when the native file dialog does not cooperate.
 * Dismissing it must be silent; anything else must say what went wrong,
 * otherwise the button looks dead and the app looks broken.
 */

async function stubSavePicker(page: import('@playwright/test').Page, thrown: string) {
  await page.addInitScript((kind: string) => {
    Object.assign(window, {
      showSaveFilePicker: async () => {
        if (kind === 'abort') throw new DOMException('aborted', 'AbortError');
        if (kind === 'security') {
          throw new DOMException('Must be handling a user gesture', 'SecurityError');
        }
        if (kind === 'illegal') throw new TypeError('Illegal invocation');
        throw new Error('something odd');
      },
    });
  }, thrown);
  await page.goto('/');
}

async function submitName(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Create new file' }).click();
  await page.getByLabel('Your name').fill('Alex');
  await page.getByRole('button', { name: 'Continue' }).click();
}

test('dismissing the dialog leaves the form usable and says nothing', async ({ page }) => {
  await stubSavePicker(page, 'abort');
  await submitName(page);

  await expect(page.getByLabel('Your name')).toHaveValue('Alex');
  await expect(page.locator('.field-error')).toBeHidden();
});

test('a blocked dialog explains itself instead of failing silently', async ({ page }) => {
  await stubSavePicker(page, 'security');
  await submitName(page);

  const error = page.locator('.field-error');
  await expect(error).toBeVisible();
  await expect(error).toContainText(/SecurityError/i);
});

test('an unexpected error names itself so it can be reported', async ({ page }) => {
  await stubSavePicker(page, 'illegal');
  await submitName(page);

  const error = page.locator('.field-error');
  await expect(error).toBeVisible();
  await expect(error).toContainText(/Illegal invocation/i);
});

test('a browser with no picker at all says so', async ({ page }) => {
  await page.addInitScript(() => {
    // Pretend the API exists during detection but vanishes before use, which is
    // what an extension or a hardened browser profile can do.
    Object.assign(window, { showSaveFilePicker: undefined, showOpenFilePicker: () => undefined });
  });
  await page.goto('/');
  await submitName(page);

  await expect(page.locator('.field-error')).toBeVisible();
});
