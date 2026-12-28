import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { loginAs, goToView } from './helpers-e2e';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173';

async function watchAlerts(page: import('@playwright/test').Page) {
  const alerts: string[] = [];
  page.on('dialog', async (dialog) => {
    if (dialog.type() === 'alert') alerts.push(dialog.message());
    await dialog.dismiss();
  });
  return alerts;
}

test.describe('Exports réels sans popup alert()', () => {
  test('Export PDF (jsPDF) télécharge un vrai fichier .pdf', async ({ page }) => {
    const alerts = await watchAlerts(page);
    await loginAs(page, 'qa');
    await goToView(page, '#reporting');
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }),
      page.getByRole('button', { name: /Rapport PDF Direction/i }).click(),
    ]);
    expect(download.suggestedFilename().toLowerCase()).toMatch(/\.pdf$/);
    const path = await download.path();
    expect(path).toBeTruthy();
    expect(fs.statSync(path!).size).toBeGreaterThan(1000);
    expect(alerts).toEqual([]);
  });

  test('Export CSV télécharge un vrai fichier .csv', async ({ page }) => {
    const alerts = await watchAlerts(page);
    await loginAs(page, 'qa');
    await goToView(page, '#reporting');
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }),
      page.getByRole('button', { name: /^CSV$/i }).click(),
    ]);
    expect(download.suggestedFilename().toLowerCase()).toMatch(/\.csv$/);
    const path = await download.path();
    const content = fs.readFileSync(path!, 'utf-8');
    expect(content.split('\n').length).toBeGreaterThan(1);
    expect(alerts).toEqual([]);
  });

  test('Export Markdown télécharge un vrai fichier .md', async ({ page }) => {
    const alerts = await watchAlerts(page);
    await loginAs(page, 'admin'); // Wiki Post-Mortem : rôles dev, sec, admin uniquement
    await goToView(page, '#wiki');
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }),
      page.locator('button[title="Exporter Markdown"]').click(),
    ]);
    expect(download.suggestedFilename().toLowerCase()).toMatch(/\.md$/);
    const path = await download.path();
    const content = fs.readFileSync(path!, 'utf-8');
    expect(content).toContain('#');
    expect(alerts).toEqual([]);
  });

  test('Export JSON : un bouton d’export JSON doit être disponible sans alert()', async ({ page }) => {
    const alerts = await watchAlerts(page);
    await loginAs(page, 'qa');
    await goToView(page, '#reporting');
    const jsonButton = page.getByRole('button', { name: /JSON/i });
    await expect(jsonButton.first()).toBeVisible({ timeout: 5000 });
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }),
      jsonButton.first().click(),
    ]);
    expect(download.suggestedFilename().toLowerCase()).toMatch(/\.json$/);
    expect(alerts).toEqual([]);
  });
});
