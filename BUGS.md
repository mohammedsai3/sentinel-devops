# Journal des bugs — Sentinel DevOps (QA fonctionnel)

**Responsable QA :** Aymene Farsi  
**Branche :** `qa/aymen-tests-e2e-api`  
**Date des essais :** 27-28/12/2026 (relances après merge `origin/main@6a3ea7d`)  
**Environnement :** Node v24.12.0 · npm 11.11.0 · Vitest 5.1.2 · Playwright 1.66.1 · Windows (port 5000 réservé, backend sur `5050`, frontend sur `5173`)  
**Référence :** `GUIDE_AYMEN_TESTING_E2E_QA.pdf` · Dépôt `mohammedsai3/sentinel-devops`

> **Mise à jour 28/12/2026 (clé Groq configurée localement) :** la clé Groq a été ajoutée dans `.env` local (non commité, jamais affiché). Après redémarrage du backend, les fonctions IA ont été retestées et fonctionnent. Les échecs IA observés précédemment étaient dus à l'absence de clé valide (environnement), **pas à un bug applicatif**.

---

## B-1 [Résolu / non-bug applicatif] Fonctions IA indisponibles sans clé Groq — revalidé avec clé valide

- **Constat initial (27-28/12/2026 avant clé) :** les endpoints IA (`/api/qa/run-project-tests`, `/api/groq/rca`, `/api/groq/hotfix`, `/api/groq/postmortem`, `/api/security/scan-project`, copilot War Room) renvoyaient `500` avec `Groq HTTP 401 Invalid API Key` car `.env` contenait un placeholder.
- **Revalidation (28/12/2026, clé Groq valide configurée localement) :**
  - `POST /api/qa/run-project-tests` => **200** (testCases retournés).
  - `POST /api/groq/rca` => **200** (rcaSummary, confidence, inferenceTimeMs).
  - `POST /api/groq/hotfix` => **200** (patch).
  - `POST /api/groq/postmortem` => **200** (postMortem 5 Pourquoi).
  - `POST /api/groq/triage` => **200**.
  - `POST /api/security/scan-project` => **200** (vulnérabilités/score).
  - Copilot War Room (`POST /api/incidents/{id}/messages` avec `@copilot`) => **201** avec `copilotMessage` présent.
- **Suites après revalidation :** Vitest **20/20 PASS** ; Playwright **15/16 PASS** (seul échec restant = B-2 export JSON) ; `server/test-all.js` **14/14 PASS**.
- **Conclusion :** pas de bug applicatif Groq. Les échecs précédents étaient dus à la configuration de clé manquante.

## B-2 [Majeur — confirmé] Bouton « Exporter JSON » absent de la vue Reporting

- **Périmètre :** `#reporting` (Executive Reporting), rôle `qa`.
- **Attendu (guide) :** export JSON signé téléchargeable sans `alert()`.
- **Résultat observé (28/12/2026, relance) :** seuls PDF (jsPDF), CSV et Markdown présents ; aucun bouton `/JSON/i`. Test Playwright `exports.spec.ts > Export JSON` échoue toujours.
- **Preuve :** `../rapport-qa/captures/BUG_export_json_absent.png`, `../rapport-qa/captures/C05_exports.png`.
- **Recommandation :** ajouter export JSON (Blob download, sans alert).

## B-3 [Majeur / environnement — confirmé] PostgreSQL 18 non connecté → repli JSON Persistent Store

- **Périmètre :** `GET /api/database/status`.
- **Résultat observé (28/12/2026) :** `engine: "JSON Persistent Store"`, `postgresql.connected: false`, `localJson.active: true`.
- **Impact :** persistance relationnelle PostgreSQL annoncée non active.
- **Preuve :** `../rapport-qa/captures/BUG_postgres_fallback.png`, `../rapport-qa/captures/C07_api_database_status.png`.
- **Recommandation :** corriger configuration PostgreSQL (`DATABASE_URL`/auth) ou documenter clairement le mode local.

## B-4 [Résolu / observation close] Indicateur `groqConfigured` cohérent quand la clé est valide

- **Constat initial :** `groqConfigured: true` pouvait prêter à confusion quand la clé était invalide.
- **Revalidation :** avec clé valide, le healthcheck et les appels IA sont cohérents (IA fonctionnelle). Pas d'anomalie fonctionnelle restante constatée.
- **Recommandation (amélioration optionnelle) :** distinguer « clé présente » vs « clé validée » dans le healthcheck.

## B-5 [Majeur UI — non corrigé sur main] Sélecteur de rôle potentiellement hors viewport à 1440×900

- **Périmètre :** `src/components/Header.tsx`.
- **Résultat observé (campagne initiale) :** sélecteur à `x≈1433` / largeur `~164 px` (viewport 1440), clic DOM forcé nécessaire en E2E. Aucun correctif applicatif sur `origin/main`.
- **Impact :** accessibilité/bascule de rôle dégradée sur écran standard.
- **Recommandation :** corriger layout header (overflow/flex/min-width).

## B-6 [Mineur — inchangé] Authentification frontend locale vs `/api/auth/login`

- **Constat :** le formulaire UI valide contre données locales (`SEED_USERS`/localStorage) alors que `POST /api/auth/login` backend fonctionne.
- **Impact :** divergence possible session UI / backend.
- **Recommandation :** brancher le login UI sur l'API.

## B-7 [Mineur — inchangé] `groqClient.auditProject` masque une erreur backend par fallback statique

- **Constat :** fallback silencieux possible côté UI en cas d'échec backend.
- **Recommandation :** afficher une erreur explicite.

## B-8 [Mineur — inchangé] `server/test-all.js` affiche un succès global même en cas d'échecs

- **Constat :** message final « ✅ TOUTES LES VÉRIFICATIONS SONT PASSÉES AVEC SUCCÈS ! » imprimé indépendamment du résultat réel (observé lors du run avec clé absente : 8 PASS/6 FAIL + exit code 1). Run avec clé valide : 14/14 PASS.
- **Recommandation :** conditionner le message final au code de sortie/résumé.

## B-9 [Mineur — confirmé] Vulnérabilités dépendances (`npm audit --audit-level=high`)

- **Résultat (28/12/2026) :** 3 vulnérabilités (1 critique, 1 élevée, 1 modérée) — `vite` 4.0.0-6.4.5 (critique), `dompurify < 3.5.0` (élevée), `semver 6.0.0-6.3.1` (modérée).
- **Recommandation :** montée de versions contrôlée / `npm audit fix` puis re-test.

## B-10 [Mineur / portabilité — inchangé] Ports 5000 codés en dur / port 5000 réservé sur poste QA

- **Constat :** `server/test-all.js` (et certains scripts) figés sur `http://127.0.0.1:5000`; le poste QA réserve le port 5000.
- **Contournement utilisé (sans modifier le code app) :** backend sur `PORT=5050`, frontend avec `VITE_API_URL=http://127.0.0.1:5050`, copie temporaire de test-all.js pointant vers 5050.
- **Recommandation :** paramétrer `API_BASE_URL` partout.

---

## Synthèse

| Statut | Identifiants | Commentaire |
| --- | --- | --- |
| Résolu / non-bug applicatif | B-1, B-4 | IA Groq fonctionne avec clé valide ; échecs précédents dus à clé manquante |
| Majeur (ouvert) | B-2, B-3, B-5 | Export JSON absent, PostgreSQL fallback JSON, sélecteur rôle hors viewport |
| Mineur (ouvert) | B-6, B-7, B-8, B-9, B-10 | Auth frontend locale, fallback audit silencieux, message test-all.js, npm audit, portabilité |

**Contrôle sécurité dépôt :** `.env` n'est pas suivi par Git (`git ls-files -- .env` vide) et ne doit jamais être commité.
