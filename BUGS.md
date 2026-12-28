# Journal des bugs — Sentinel DevOps (QA fonctionnel)

**Responsable QA :** Aymene Farsi  
**Branche :** `qa/aymen-tests-e2e-api`  
**Date des essais :** 27-28/12/2026 (relance après fusion `origin/main@6a3ea7d`)  
**Environnement :** Node v24.12.0 · npm 11.11.0 · Vitest 5.1.2 · Playwright 1.66.1 · Windows (port 5000 réservé, backend sur `5050`, frontend sur `5173`)  
**Référence :** `GUIDE_AYMEN_TESTING_E2E_QA.pdf` · Dépôt `mohammedsai3/sentinel-devops`

> **Mise à jour 28/12/2026 :** `origin/main` fusionné dans `qa/aymen-tests-e2e-api` (merge `6a3ea7d`, seul ajout côté main : `tests/tasnim/security-scan.test.js`, aucun correctif applicatif). Les tests ont été relancés. **Les fonctions IA (Groq) n'ont pas pu être testées faute de clé Groq valide** (`GROQ_API_KEY` placeholder local, non commité) ; cela n'est **pas comptabilisé comme un bug applicatif**. Les échecs de tests dépendant exclusivement de Groq sont signalés comme « non testables (clé Groq absente) ».

---

## B-1 [Non testable — environnement / clé Groq absente] Fonctions IA non validables sans clé Groq valide

- **Périmètre :** `/api/qa/run-project-tests`, `/api/groq/rca`, `/api/groq/hotfix`, `/api/groq/postmortem`, `/api/security/scan-project`, Copilote War Room, bouton « Lancer la Suite E2E Complète ».
- **Constat :** sans clé Groq valide (placeholder local dans `.env`), les endpoints IA renvoient `HTTP 500 Groq HTTP 401 Invalid API Key` et le message « Suite de tests validée » n'apparaît pas.
- **Statut :** **non compté comme bug applicatif**. La validation fonctionnelle IA doit être refaite quand une clé Groq valide sera fournie (variable locale, jamais commitée).
- **Impact sur les tests :** 1 échec Vitest (`api-contracts.test.js` sur `POST /api/qa/run-project-tests`) et 1 échec Playwright (`cockpit-qa.spec.ts` suite E2E complète) sont dus à cette absence de clé, pas à un défaut fonctionnel constaté du code.
- **Preuves :** `../rapport-qa/vitest-output.txt`, `../rapport-qa/playwright-output.txt`, `../rapport-qa/captures/BUG_suite_qa.png`.

## B-2 [Majeur — confirmé après merge] Bouton « Exporter JSON » absent de la vue Reporting

- **Périmètre :** `#reporting` (« Executive Reporting »), rôle `qa`.
- **Attendu (guide) :** export « JSON signé » téléchargeant un fichier réel, sans `alert()`.
- **Résultat observé (28/12/2026) :** seuls les boutons PDF (jsPDF), CSV et Markdown sont présents ; aucun bouton `/JSON/i` détecté. Le test `exports.spec.ts > Export JSON` échoue toujours.
- **Impact :** format d'export attendu par le guide manquant.
- **Preuve :** `../rapport-qa/captures/BUG_export_json_absent.png`, `../rapport-qa/captures/C05_exports.png`.
- **Recommandation :** ajouter un export JSON (téléchargement Blob, sans `alert()`).

## B-3 [Majeur / environnement — confirmé] PostgreSQL 18 non connecté → repli sur `JSON Persistent Store`

- **Périmètre :** `GET /api/database/status`.
- **Résultat observé (28/12/2026) :** `engine: "JSON Persistent Store"`, `postgresql.connected: false`, `localJson.active: true`.
- **Impact :** persistance relationnelle PostgreSQL annoncée non active ; stockage JSON local utilisé.
- **Preuve :** `../rapport-qa/captures/BUG_postgres_fallback.png`, `../rapport-qa/captures/C07_api_database_status.png`.
- **Recommandation :** vérifier `DATABASE_URL` / identifiants PostgreSQL ; afficher l'état réel dans l'UI.

## B-4 [Mineur — observabilité, lié à la configuration IA] `/api/health` annonce `groqConfigured: true` alors que la clé n'est pas validée

- **Périmètre :** `GET /api/health`.
- **Résultat observé (28/12/2026) :** `status: "ok"`, `groqConfigured: true` alors qu'aucune clé Groq valide n'est disponible pour exécuter les appels IA.
- **Impact :** le healthcheck indique une configuration présente mais ne prouve pas la validité de la clé ; à interpréter avec prudence. (Ne pas confondre avec un échec fonctionnel des parcours non-IA.)
- **Preuve :** `../rapport-qa/captures/BUG_health_groq_configured.png`, `../rapport-qa/captures/C06_api_health.png`.
- **Recommandation :** distinguer « clé présente » de « clé validée » / statut `degraded` lorsque le moteur IA n'est pas utilisable.

## B-5 [Majeur UI — inchangé] Sélecteur de rôle déborde du viewport à 1440×900

- **Périmètre :** `src/components/Header.tsx`.
- **Résultat observé :** lors des campagnes précédentes, sélecteur positionné à `x≈1433` pour `~164 px` de large (viewport 1440×900) ; clic DOM nécessaire en E2E. Aucun correctif applicatif dans `origin/main`.
- **Impact :** bascule de rôle difficile/inaccessible à la souris sur écran standard.
- **Recommandation :** corriger la mise en page du header (overflow/flex/min-width).

## B-6 [Mineur — inchangé] Authentification frontend locale et non via `/api/auth/login`

- **Périmètre :** `src/db/database.ts` (`SEED_USERS`) / formulaire de connexion.
- **Résultat observé :** la connexion UI valide contre des données locales ; `POST /api/auth/login` fonctionne côté backend (testé OK) mais n'est pas utilisé par le formulaire.
- **Impact :** divergence possible entre session UI et état backend.
- **Recommandation :** brancher le formulaire sur `POST /api/auth/login`.

## B-7 [Mineur — inchangé] `groqClient.auditProject` masque les erreurs backend par un fallback statique

- **Périmètre :** client d'audit projet frontend.
- **Résultat observé :** en cas d'échec backend, l'UI peut afficher un résultat de démonstration sans signaler l'erreur.
- **Impact :** risque de faux sentiment de succès.
- **Recommandation :** propager l'erreur et afficher un état d'échec explicite.

## B-8 [Mineur — inchangé] `server/test-all.js` affiche un succès global malgré des échecs

- **Périmètre :** `server/test-all.js`.
- **Résultat observé :** 8 PASS / 6 FAIL (échecs liés aux appels IA non testables sans clé) mais le script affiche « ✅ TOUTES LES VÉRIFICATIONS SONT PASSÉES AVEC SUCCÈS ! ».
- **Impact :** lecture trompeuse.
- **Recommandation :** conditionner le message final au code de sortie réel et afficher un récapitulatif.

## B-9 [Mineur — confirmé] Trois vulnérabilités de dépendances (`npm audit --audit-level=high`)

- **Résultat observé (28/12/2026) :** 3 vulnérabilités (1 modérée, 1 élevée, 1 critique) — `vite` 4.0.0-6.4.5 (critique), `dompurify < 3.5.0` (élevée), `semver 6.0.0-6.3.1` (modérée).
- **Recommandation :** montée de version contrôlée / `npm audit fix` par le responsable backend, puis re-test.

## B-10 [Mineur / portabilité — inchangé] Ports 5000 codés en dur et port 5000 réservé sur le poste QA

- **Périmètre :** `server/test-all.js`, tests/scripts figés sur `5000` ; machine QA avec plage TCP exclue incluant 5000.
- **Résultat observé :** backend lancé sur `5050` + `VITE_API_URL=http://127.0.0.1:5050` pour les tests ; copie temporaire hors dépôt utilisée pour `test-all.js`.
- **Recommandation :** externaliser `API_BASE_URL`/`BASE_URL` dans les scripts et documenter le port.

---

## Synthèse

| Sévérité | Identifiants | Commentaire |
| --- | --- | --- |
| Non testable (clé Groq absente, non bug app) | B-1 | Fonctions IA à revalider avec une vraie clé locale |
| Majeur | B-2, B-3, B-5 | Export JSON absent, PostgreSQL en repli JSON, sélecteur de rôle hors viewport |
| Mineur | B-4, B-6, B-7, B-8, B-9, B-10 | Observabilité/config, auth frontend locale, fallback silencieux, script trompeur, audit npm, portabilité |

**Aucun correctif applicatif n'a été observé sur `origin/main` entre `edfe059` et `6a3ea7d` (seul ajout : test Tasnim).** Les bugs B-2 à B-10 restent ouverts/confirmés ; B-1 est requalifié en limitation de test (clé Groq absente).
