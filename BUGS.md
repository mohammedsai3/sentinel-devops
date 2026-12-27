# Journal des bugs — Sentinel DevOps (QA fonctionnel)

**Responsable QA :** Aymene Farsi  
**Branche :** `qa/aymen-tests-e2e-api`  
**Date des essais :** 27/12/2026  
**Environnement :** Node v24.12.0 · npm 11.11.0 · Vitest 5.1.2 · Playwright 1.66.1 · Windows (port 5000 réservé, backend sur `5050`, frontend sur `5173`)  
**Référence :** `GUIDE_AYMEN_TESTING_E2E_QA.pdf` · Dépôt `mohammedsai3/sentinel-devops`

> **Remarque sur l'historique :** aucun `BUGS.md` ni répertoire `tests/aymen/` n'existait sur `main` ni dans l'historique Git au moment de la reprise. Les éventuels bugs « B-1 à B-16 » mentionnés dans des rapports précédents ne sont donc pas vérifiables à partir du dépôt. La numérotation ci-dessous correspond uniquement aux anomalies **réellement observées** pendant cette campagne. Les captures mentionnées se trouvent dans `../rapport-qa/captures/`.

---

## B-1 [Bloquant] Clé Groq invalide : échec 500 des endpoints IA et de la suite E2E du Cockpit QA

- **Périmètre :** `/api/qa/run-project-tests`, `/api/groq/rca`, `/api/groq/hotfix`, `/api/groq/postmortem`, `/api/security/scan-project`, `POST /api/incidents/{id}/messages` (Copilote War Room), bouton « Lancer la Suite E2E Complète » (`#cockpit`).
- **Reproduction :** avec `.env` contenant la valeur placeholder issue de `.env.example` (clé non renseignée), appeler `POST /api/qa/run-project-tests` ou cliquer sur « Lancer la Suite E2E Complète » après import de projet.
- **Résultat observé :** `HTTP 500` avec `{"error":"Groq HTTP 401: {\"error\":{\"message\":\"Invalid API Key\",\"type\":\"invalid_request_error\",\"code\":\"invalid_api_key\"}}"}` ; `copilotMessage: null` en War Room ; le message « Suite de tests validée » n'apparaît jamais (attente 30 s).
- **Impact :** 1 test Vitest sur 20 (`api-contracts.test.js`), 1 test Playwright sur 16 (`cockpit-qa.spec.ts`) et 6 tests sur 14 de `server/test-all.js` échouent. Toute la chaîne IA (RCA, patch, post-mortem 5 Pourquoi, triage, scan SAST) est indisponible.
- **Preuves :** `../rapport-qa/captures/BUG_suite_qa.png`, `../rapport-qa/captures/C04_resultat_suite.png`, `../rapport-qa/vitest-output.txt`, `../rapport-qa/playwright-output.txt`, `../rapport-qa/test-all-output.txt`.
- **Cause / recommandation :** configuration `.env` à renseigner par Aymene avec une clé Groq valide ; côté produit, prévoir une réponse 503 explicite et un message utilisateur plutôt qu'un 500 brut lorsque la clé est absente ou invalide. **Ne jamais commiter `.env`.**

## B-2 [Majeur] Bouton « Exporter JSON » absent de la vue Reporting

- **Périmètre :** `#reporting` (« Executive Reporting »), rôle `qa` puis `admin`.
- **Attendu (guide) :** export « JSON signé » téléchargeant un fichier réel, sans `alert()`.
- **Résultat observé :** seuls les boutons PDF (jsPDF), CSV et Markdown sont présents ; aucun élément `button` correspondant à `/JSON/i` (délai 5 s). Le test `exports.spec.ts > Export JSON` échoue.
- **Impact :** l'un des 4 formats attendus par le guide est manquant ; 1 test Playwright sur 16 en échec.
- **Preuve :** `../rapport-qa/captures/BUG_export_json_absent.png`, `../rapport-qa/captures/C05_exports.png`.
- **Recommandation :** ajouter un bouton d'export JSON (avec signature/hash si spécifié) déclenchant un téléchargement `Blob`, sans popup `alert()`.

## B-3 [Majeur / environnement] PostgreSQL 18 non connecté → repli sur `JSON Persistent Store`

- **Périmètre :** `GET /api/database/status`, persistance globale.
- **Résultat observé :** `engine: "JSON Persistent Store"`, `postgresql.connected: false`, `localJson.active: true` ; erreur d'authentification PostgreSQL dans les logs du backend au démarrage.
- **Impact :** la persistance relationnelle annoncée (PostgreSQL 18, mode hybride) n'est pas active ; seul le stockage JSON local est utilisé. Les données créées pendant les tests sont conservées dans le fichier JSON local.
- **Preuve :** `../rapport-qa/captures/BUG_postgres_fallback.png`, `../rapport-qa/captures/C07_api_database_status.png`, `../rapport-qa/test-all-output.txt` (test 11).
- **Recommandation :** vérifier `DATABASE_URL` / les identifiants PostgreSQL et l'accessibilité du serveur ; afficher clairement l'état du moteur dans l'UI.

## B-4 [Mineur] `/api/health` annonce `groqConfigured: true` malgré une clé invalide

- **Périmètre :** `GET /api/health`.
- **Résultat observé :** `status: "ok"`, `groqConfigured: true` alors que tous les appels Groq échouent en `HTTP 401 Invalid API Key` (voir B-1).
- **Impact :** faux positif de supervision : le healthcheck ne détecte pas l'indisponibilité réelle du moteur IA.
- **Preuve :** `../rapport-qa/captures/BUG_health_groq_configured.png`, `../rapport-qa/captures/C06_api_health.png`.
- **Recommandation :** distinguer « clé présente » de « clé valide » (test léger ou statut `degraded`) dans `/api/health`.

## B-5 [Majeur UI] Sélecteur de rôle déborde du viewport à 1440×900

- **Périmètre :** `src/components/Header.tsx`, sélecteur de rôle (comptes de démo `Aymane (QA)`, `Mohammed (Dev)`, `Mourad (Admin)`).
- **Résultat observé :** à `1440×900`, le sélecteur est positionné à `x ≈ 1433` pour une largeur de `≈ 164.6 px` : il dépasse du bord droit. Un clic utilisateur standard ne peut pas l'atteindre ; les tests E2E ont dû forcer le clic via DOM (`evaluate`) pour changer de rôle.
- **Impact :** fonctionnalité de bascule de rôle inutilisable à la souris sur un écran standard ; faux négatif / fragilité des tests E2E.
- **Recommandation :** corriger la mise en page du header (flex/min-width/overflow) afin que le sélecteur reste entièrement dans le viewport.

## B-6 [Mineur] Authentification frontend locale et non via `/api/auth/login`

- **Périmètre :** `src/db/database.ts` (`SEED_USERS`), formulaire de connexion frontend.
- **Résultat observé :** la connexion UI valide les identifiants contre les utilisateurs locaux/`localStorage` ; l'endpoint `POST /api/auth/login` fonctionne côté backend (testé avec succès dans `api-contracts.test.js` et `test-all.js`), mais n'est pas utilisé par le formulaire.
- **Impact :** divergence entre le compte connecté dans l'interface et l'état réel de la base backend ; risque de désynchronisation des rôles et des droits.
- **Recommandation :** brancher le formulaire sur `POST /api/auth/login` et persister la session retournée par l'API.

## B-7 [Mineur] `groqClient.auditProject` masque les erreurs backend par un fallback statique

- **Périmètre :** client d'audit projet côté frontend.
- **Résultat observé :** lorsque l'appel backend échoue (B-1), l'UI affiche un résultat d'audit figé sans signaler l'échec à l'utilisateur.
- **Impact :** l'utilisateur peut croire que l'audit a réussi alors que le moteur IA n'a pas répondu ; les tests E2E d'import passent alors que la fonctionnalité sous-jacente est en échec.
- **Recommandation :** propager l'erreur et afficher un état d'échec explicite au lieu d'un contenu de démonstration.

## B-8 [Mineur / outillage] `server/test-all.js` affiche un succès global malgré 6 échecs

- **Périmètre :** `server/test-all.js` (lignes 286-289).
- **Résultat observé :** exécution : 8 `PASS`, 6 `FAIL` (tests 5, 6, 7, 9, 12, 14, tous liés à B-1) et `process.exitCode = 1`, mais le script imprime malgré tout « ✅ TOUTES LES VÉRIFICATIONS SONT PASSÉES AVEC SUCCÈS ! ».
- **Impact :** lecture trompeuse des résultats en CI ou en démonstration.
- **Recommandation :** conditionner le message final à `process.exitCode === 0` et afficher un récapitulatif passé/échoué.

## B-9 [Mineur / sécurité] Trois vulnérabilités de dépendances (`npm audit --audit-level=high`)

- **Résultat observé :** `3 vulnerabilities (1 moderate, 1 high, 1 critical)`, sortie code 1 :
  - `vite` 4.0.0–6.4.5 — **critique** (`GHSA-8g5g-mxqh-grgj`, `GHSA-p4f5-76q4-ffq7`) ;
  - `dompurify` < 3.5.0 — **élevée** (`GHSA-hrxw-jjj6-2g2j`) ;
  - `semver` 6.0.0–6.3.1 — **modérée** (`GHSA-rfgr-cjwv-66j6`).
- **Impact :** risque sur le serveur de développement et le sanitisateur HTML ; à traiter avant mise en production.
- **Recommandation :** planifier `npm audit fix` / montée de version contrôlée par le responsable backend, puis rejouer `npm run build`.

## B-10 [Mineur / portabilité] Ports 5000 codés en dur et port 5000 réservé sur la machine QA

- **Périmètre :** `server/test-all.js` (`const BASE = 'http://127.0.0.1:5000'`), `tests/tasnim/waf-validation.test.js` (`localhost:5000`), `tests/aymen/api-contracts.test.js` (défaut `5000`, surchargeable via `API_BASE_URL`), configuration Windows locale (`netsh interface ipv4 show excludedportrange protocol=tcp` : `5000-5000`).
- **Résultat observé :** le backend ne peut pas écouter sur `5000` (`EACCES`) ; il a été démarré sur `PORT=5050` avec `VITE_API_URL=http://127.0.0.1:5050`, sans modification du code applicatif. `server/test-all.js` a été exécuté depuis une copie temporaire hors dépôt réécrivant l'URL vers `5050`.
- **Impact :** les scripts figés sur `5000` ne fonctionnent pas sur cette machine sans libération du port ou paramétrage par variable d'environnement.
- **Recommandation :** externaliser l'URL de base dans `API_BASE_URL`/`BASE_URL` pour tous les scripts de test, et libérer le port 5000 (ou choisir un port libre) sur le poste QA.

---

## Synthèse par sévérité

| Sévérité | Identifiants | Commentaire |
| --- | --- | --- |
| Bloquant | B-1 | Clé Groq invalide (configuration à fournir + gestion d'erreur à améliorer) |
| Majeur | B-2, B-3, B-5 | Export JSON absent, PostgreSQL en repli JSON, sélecteur de rôle hors viewport |
| Mineur | B-4, B-6, B-7, B-8, B-9, B-10 | Healthcheck trompeur, auth frontend locale, fallback silencieux, script trompeur, audit npm, portabilité |

**Aucune popup `alert()`** n'a été détectée dans `src/` : les exports PDF, CSV et Markdown téléchargent de vrais fichiers (vérifié par Playwright `acceptDownloads`).
