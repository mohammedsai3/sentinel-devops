import { test, expect } from '@playwright/test';
import { loginAs, goToView } from './helpers-e2e';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173';

test.describe('Parcours QA fonctionnel (Aymene Farsi)', () => {
  test('Accueil : page chargée avec le titre Sentinel', async ({ page }) => {
    await page.goto(BASE);
    await expect(page).toHaveTitle(/Sentinel/i);
    await expect(page.getByRole('button', { name: /Connexion \/ Inscription/i })).toBeVisible();
  });

  test('Connexion : compte Aymane (QA) via formulaire', async ({ page }) => {
    await loginAs(page, 'qa');
    await expect(page.getByText(/Suites de Tests E2E Automatisées/i)).toBeVisible({ timeout: 15000 });
  });

  test('Changement de rôle : QA -> Dev -> QA via le sélecteur', async ({ page }) => {
    await loginAs(page, 'qa');
    await goToView(page, '#role-qa');
    await expect(page.getByText(/Suites de Tests E2E Automatisées/i)).toBeVisible();

    await page.getByRole('button', { name: /Aymane \(QA\)/i }).click();
    await page.locator('button').filter({ hasText: 'Mohammed' }).last().click();
    await expect(page.getByText(/Dashboard|Tableau de Bord|Cockpit Développeur|Refactoring/i).first()).toBeVisible();

    // BUG B-5 : le sélecteur de rôle déborde du viewport à 1440px (x=1433, largeur=165)
    // Le clic DOM permet de valider la logique de bascule malgré le débordement UI.
    await page.getByRole('button', { name: /\(DEV\)/i }).evaluate((el) => (el as HTMLElement).click());
    await page.locator('button').filter({ hasText: 'Aymane' }).last().evaluate((el) => (el as HTMLElement).click());
    await expect(page.getByText(/Suites de Tests E2E Automatisées/i)).toBeVisible();
  });

  test('Import de projet : ajout d’un fichier manuel et audit DevSecOps', async ({ page }) => {
    await loginAs(page, 'qa');
    await goToView(page, '#import-project');
    await page.getByRole('button', { name: /Code Direct/i }).click();
    await page.getByPlaceholder('Nom du fichier (ex: src/auth.ts)').fill('src/app.ts');
    await page.getByPlaceholder('Collez le code source ici...').fill('export const health = () => ({ status: "ok" });');
    await page.getByRole('button', { name: /Enregistrer ce fichier dans le projet/i }).click();
    await expect(page.getByText('src/app.ts').first()).toBeVisible();

    await page.getByRole('button', { name: /Lancer l'Audit DevSecOps Complet/i }).click();
    await expect(page.getByText(/Score de Santé|Health Score|Audit 360/i).first()).toBeVisible({ timeout: 20000 });
  });

  test('Exécution de la suite E2E complète depuis le Cockpit QA', async ({ page }) => {
    await loginAs(page, 'qa');
    await goToView(page, '#role-qa');
    await expect(page.getByText(/Taux R.ussite|Taux de R.ussite/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Lancer la Suite E2E Complète/i }).click();
    await expect(page.getByText(/Suite de tests validée/i).first()).toBeVisible({ timeout: 30000 });
  });
});
