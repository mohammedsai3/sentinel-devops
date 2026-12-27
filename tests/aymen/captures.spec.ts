import { test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { loginAs, goToView } from './helpers-e2e';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173';
const API = process.env.API_BASE_URL || 'http://127.0.0.1:5050';
const OUT = path.resolve(process.cwd(), '../rapport-qa/captures');

fs.mkdirSync(OUT, { recursive: true });

async function shot(page: import('@playwright/test').Page, name: string, fullPage = false) {
  await page.screenshot({ path: path.join(OUT, name), fullPage });
  console.log(`[CAPTURE] ${name}`);
}

test.describe('Captures pour le rapport Word', () => {
  test('C01 accueil', async ({ page }) => {
    await page.goto(BASE);
    await page.waitForTimeout(800);
    await shot(page, 'C01_accueil.png');
  });

  test('C02 rôle QA', async ({ page }) => {
    await loginAs(page, 'qa');
    await goToView(page, '#role-qa');
    await page.waitForTimeout(600);
    await shot(page, 'C02_role_qa.png');
  });

  test('C03 import de projet', async ({ page }) => {
    await loginAs(page, 'qa');
    await goToView(page, '#import-project');
    await page.getByRole('button', { name: /Code Direct/i }).click();
    await page.getByPlaceholder('Nom du fichier (ex: src/auth.ts)').fill('src/app.ts');
    await page.getByPlaceholder('Collez le code source ici...').fill('export const health = () => ({ status: "ok" });');
    await page.getByRole('button', { name: /Enregistrer ce fichier dans le projet/i }).click();
    await page.waitForTimeout(600);
    await shot(page, 'C03_import_projet.png');
  });

  test('C04 résultat de la suite', async ({ page }) => {
    await loginAs(page, 'qa');
    await goToView(page, '#role-qa');
    await page.getByRole('button', { name: /Lancer la Suite E2E Complète/i }).click();
    await page.waitForTimeout(2500);
    await shot(page, 'C04_resultat_suite.png');
  });

  test('C05 exports (PDF/CSV + absence JSON)', async ({ page }) => {
    await loginAs(page, 'qa');
    await goToView(page, '#reporting');
    await page.waitForTimeout(600);
    await shot(page, 'C05_exports.png');
  });

  test('C06 /api/health + C07 /api/database/status', async ({ page }) => {
    await page.goto(`${API}/api/health`);
    await shot(page, 'C06_api_health.png');
    await page.goto(`${API}/api/database/status`);
    await shot(page, 'C07_api_database_status.png');
  });

  test('Captures des bugs visibles', async ({ page }) => {
    await loginAs(page, 'qa');
    await goToView(page, '#role-qa');
    await page.getByRole('button', { name: /Lancer la Suite E2E Complète/i }).click();
    await page.waitForTimeout(2500);
    await shot(page, 'BUG_suite_qa.png');

    await goToView(page, '#reporting');
    await page.waitForTimeout(600);
    await shot(page, 'BUG_export_json_absent.png');

    await page.goto(`${API}/api/database/status`);
    await shot(page, 'BUG_postgres_fallback.png');

    await page.goto(`${API}/api/health`);
    await shot(page, 'BUG_health_groq_configured.png');
  });
});
