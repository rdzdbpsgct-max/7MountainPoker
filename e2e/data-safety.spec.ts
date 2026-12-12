import { test, expect } from '@playwright/test';
import { goToSetup } from './helpers';

test.describe('Data safety', () => {
  test('backup dialog opens from the header and offers export + restore', async ({ page }) => {
    await goToSetup(page);

    await page.getByTestId('header-backup').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('backup-export')).toBeVisible();
    await expect(page.getByTestId('backup-import-input')).toBeAttached();

    // Export triggers a JSON download
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('backup-export').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.json$/);
  });
});
