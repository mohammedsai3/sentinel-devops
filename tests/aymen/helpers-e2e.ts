import { expect, type Page } from '@playwright/test';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173';

const ACCOUNTS = {
  qa: { email: 'aymane@corp.sentinel', password: 'qa123', name: 'Aymane' },
  dev: { email: 'mohammed@corp.sentinel', password: 'dev123', name: 'Mohammed' },
  sec: { email: 'tasnim@corp.sentinel', password: 'sec123', name: 'Tasnim' },
  admin: { email: 'mourad@corp.sentinel', password: 'admin123', name: 'Mourad' },
} as const;

export type RoleKey = keyof typeof ACCOUNTS;

/** Connexion réelle via le formulaire de l'application (session + rôle actifs). */
export async function loginAs(page: Page, role: RoleKey) {
  const acc = ACCOUNTS[role];
  await page.goto(`${BASE}/#login`);
  await page.getByPlaceholder('ex: mohammed@corp.sentinel').fill(acc.email);
  await page.locator('input[type="password"]').first().fill(acc.password);
  await page.getByRole('button', { name: /Se Connecter & Accéder à Mon Rôle/i }).click();
  await expect(page.getByText(acc.name, { exact: true }).first()).toBeVisible({ timeout: 15000 });
  // Attendre la fin de la navigation post-connexion (hash role-<rôle>)
  await page.waitForFunction((r) => window.location.hash.includes(`role-${r}`), role, { timeout: 15000 });
  await page.waitForTimeout(300);
}

/** Navigation interne par hash sans rechargement (conserve la session RBAC). */
export async function goToView(page: Page, hashView: string) {
  await page.evaluate((h) => { window.location.hash = h; }, hashView);
  await page.waitForTimeout(600);
}
