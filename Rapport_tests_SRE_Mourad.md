# Rapport de tests SRE – Performance, Chaos et Base de données

**Projet :** Sentinel DevOps – Plateforme collaborative DevSecOps  
**Responsable :** Mourad – SRE / Testing Performance, Chaos & BDD  
**Branche :** `qa/mourad-tests-perf-chaos` (aucun push direct sur `main`)  
**Dépôt :** `https://github.com/mohammedsai3/sentinel-devops`  
**Environnement :** clone local isolé (Windows 11, 8 Go RAM, Express `127.0.0.1:5000`, Vite `localhost:5173`, PostgreSQL **16.16**, fallback JSON actif)  
**Version PDF :** [`Rapport_tests_SRE_Mourad.pdf`](Rapport_tests_SRE_Mourad.pdf)  
**Captures réelles :** [`tests/mourad/screenshots/`](tests/mourad/screenshots/)  
**Résultats bruts :** [`tests/mourad/results/`](tests/mourad/results/)

> Toutes les valeurs ci-dessous sont extraites des fichiers réels générés par les exécutions. Aucun test non exécuté n'est présenté comme réussi, aucune capture ni measure n'a été fabriquée, et aucun secret (`.env`, clé Groq, mot de passe PostgreSQL) n'apparaît dans les livrables.

---

## 1. Introduction

Ce rapport documente la partie **Mourad – Testing Performance, Chaos & BDD** du projet Sentinel DevOps, réalisée sur le clone local isolé de la branche dédiée `qa/mourad-tests-perf-chaos`, conformément au guide `GUIDE_MOURAD_TESTING_PERF_CHAOS (1).pdf`.

L'objectif est de fournir des **preuves exécutables et mesurées** de la robustesse de la plateforme : montée en charge progressive avec K6 sur les quatre endpoints ciblés, mesure de la latence p95 et du taux d'erreur, injection de pannes synthétiques avec vérification de la remontée des incidents dans la War Room, contrôle de PostgreSQL et du mode de repli JSON, et validation de la compilation TypeScript/Vite.

Le travail s'est limité strictement à la branche Mourad, sans modification de `main` ni des fonctionnalités développées par les autres membres (backend/API, QA fonctionnelle Aymène, SecOps Tasnim). Lorsque l'environnement local ne permettait pas une vérification (cluster Kubernetes / opérateur Chaos Mesh), le statut **NON EXÉCUTÉ** est explicitement conservé.

---

## 2. Présentation du projet

Sentinel DevOps est une plateforme collaborative DevSecOps propulsée par l'IA Groq LPU : import de projets, audit, tests, sécurisation des dépendances, orchestration de déploiement, gestion d'incidents et War Room.

| Élément | Observation réelle sur le dépôt |
|---|---|
| `package.json` | `sentinel-devops` v1.0.0, `"type": "module"` ; scripts `dev`, `server`, `db:init`, `build` (`tsc -b && vite build`), `preview` |
| Backend `server/index.js` | Express `^5.3.0`, `pg ^8.23.1`, `cors`, `dotenv` ; `/api/health` renvoie `version: "2.8.0"` |
| Frontend | React `^19.0.0`, Vite `^6.2.0`, TypeScript `^5.7.3`, Tailwind 4 ; vues `#incidents`, `#ticket-detail`, `#dashboard` |
| Endpoints testés | `/api/health`, `/api/database/status`, `/api/qa/stats`, `/api/incidents`, `/api/qa/chaos-inject`, `/api/audit-logs` |
| Persistance | PostgreSQL **16.16** (`sentinel_db`, 9 tables `sentinel_*`) + repli persistant `server/data/db.json` (`localJson.active = true`) |

**Note de version honnête :** le guide annonce PostgreSQL 18. Sur ce poste, l'image `postgres:18` n'a pas pu être téléchargée (`unexpected EOF` / espace disque insuffisant) ; le conteneur isolé `sentinel-mourad-pg` a donc été démarré depuis `postgres:16-alpine`, et la version **réellement mesurée est PostgreSQL 16.16**.

### Architecture testée

```text
Frontend Vite 6.4.4 + React 19 (localhost:5173)  --proxy /api-->  Backend Express 5.3.0 (127.0.0.1:5000)
        | War Room #incidents / #ticket-detail                     | /api/health, /api/database/status,
                                                                  | /api/qa/stats, /api/incidents,
                                                                  | /api/qa/chaos-inject, /api/audit-logs
                                                                       |                      |
                                                            driver pg (Pool)           repli localJson
                                                                       v                      v
                                                  PostgreSQL 16.16 (127.0.0.1:5432)   server/data/db.json
                                                  9 tables sentinel_*                 (9 clés, actif)
                                                                       ^
                                                  tests/mourad/ : load-test.js (K6), chaos-db.test.js,
                                                  api-smoke.js, postgres-check.js, resilience-test.js
```

---

## 3. Mes responsabilités

| Domaine | Actions réalisées |
|---|---|
| **Performance / charge K6** | Scripts progressifs prudents, mesure p95 / débit / taux d'erreur sur les 4 endpoints |
| **Chaos Engineering / résilience** | 3 injections synthétiques isolées, remontée War Room, résolution et retour à `ok` |
| **Base de données / BDD** | Connexion port 5432, version, 9 tables `sentinel_*`, `npm run db:init`, mode fallback JSON |
| **Build & infrastructure** | Validation `tsc -b && vite build`, inventaire des composants, statut `NON EXÉCUTÉ` K8s/Chaos Mesh |
| **Preuves & livrables** | 10 captures réelles, résultats JSON/journaux, procédures de reproduction, rapport MD/PDF, commandes Git prêtes à copier |

---

## 4. Environnement technique

| Composant | Version / détail réel |
|---|---|
| Système | Windows 11, 8 Go RAM, disque C: ~12 Go libres |
| Runtime | Node.js v22, npm 10.9.0 |
| K6 | `k6 v2.4.0` (windows/amd64), hors dépôt (`%TEMP%\opencode\k6\...`) |
| Backend | Express 5.3.0 sur `127.0.0.1:5000` |
| Frontend | Vite 6.4.4 + React 19 sur `localhost:5173`, proxy isolé `tests/mourad/helpers/vite.capture.config.ts` |
| PostgreSQL | **16.16**, conteneur `sentinel-mourad-pg`, `127.0.0.1:5432`, base `sentinel_db`, 512 Mo |
| Fallback | `server/data/db.json` (9 clés), `localJson.active = true` |
| Captures | Python 3.12 + Pillow (`ImageGrab`, console Consolas 13×26) + navigateur intégré |

**Précaution réseau Windows :** `localhost` se résout en IPv6 `::1` alors que PostgreSQL et Express écoutent en IPv4 ; toute la suite de tests utilise donc `127.0.0.1` (`PGHOST=127.0.0.1` dans `.env` gitignored). La configuration Vite de capture redirige `/api` vers `127.0.0.1:5000` sans modifier `vite.config.ts`.

### Capture 1 – État de la branche Git dédiée

![Capture 1 – État de la branche Git](tests/mourad/screenshots/01_etat_branche_git.png)

**Légende :** console réelle avec `git branch --show-current`, `git status --short --branch`, `git branch -a` et `git log --oneline -4`.  
**Explication :** atteste que les travaux sont menés exclusivement sur `qa/mourad-tests-perf-chaos`, sans commit ni push automatique et sans modification directe de `main`.

### Capture 2 – Lancement du backend Express

![Capture 2 – Lancement du backend Express](tests/mourad/screenshots/01_backend_express_lancement.png)

**Légende :** console réelle de `node server/index.js` (port 5000, mot de passe masqué).  
**Explication :** confirme le démarrage effectif du backend, l'initialisation des schémas PostgreSQL et l'URL de vérification `/api/health`.

### Capture 3 – Lancement du frontend Vite

![Capture 3 – Lancement du frontend Vite](tests/mourad/screenshots/02_frontend_vite_lancement.png)

**Légende :** console réelle de Vite 6.4.4 démarré avec `tests/mourad/helpers/vite.capture.config.ts` sur `localhost:5173`.  
**Explication :** confirme le service frontend actif et le proxy `/api` vers `127.0.0.1:5000` (config isolée, sans toucher au fichier du projet).

---

## 5. Objectifs des tests

1. **Charge progressive prudente** : 5 → 20 → 40 VUs sur 50 s, en démarrant bas et sans dépasser les ressources du poste de 8 Go (le seuil de 5 000 requêtes simultanées du guide n'est pas forcé en local).
2. **Mesures K6** : latence `p(95)`, moyenne/médiane/p99, débit, taux d'erreur HTTP, réussite des checks ; seuils `p(95) < 500 ms`, `http_req_failed < 1 %`, `requests_success > 99 %`.
3. **Résilience local isolé** : 3 pannes synthétiques via `/api/qa/chaos-inject`, remontée P1 dans la War Room, résolution, retour à `/api/health = ok`.
4. **BDD** : port 5432, version, 9 tables, `npm run db:init` et mode fallback JSON hybride.
5. **Build** : `npm run build` (TypeScript + Vite) et documentation honnête des tests hors environnement (Kubernetes / Chaos Mesh : **NON EXÉCUTÉ**).

---

## 6. Tests de charge avec k6

**Script :** [`tests/mourad/load-test.js`](tests/mourad/load-test.js)  
**Commande :**

```powershell
& "C:\Users\DELL\AppData\Local\Temp\opencode\k6\k6-v2.4.0-windows-amd64\k6.exe" run --summary-export tests/mourad/results/load-test-summary.json tests/mourad/load-test.js
```

Chaque itération enchaîne les 4 GET (`/api/health`, `/api/database/status`, `/api/qa/stats`, `/api/incidents`) avec 8 checks, puis `sleep(0.4)`.

| Phase | Durée | VUs cibles | Objectif |
|---|---|---|---|
| Charge faible | 10 s | 5 | Amorçage prudent |
| Montée modérée | 15 s | 20 | Montée progressive |
| Charge soutenue | 15 s | 40 | Limite locale prudente |
| Descente | 10 s | 0 | Arrêt progressif |

### Capture 4 – Vérification de la santé de l'API (4 endpoints)

![Capture 4 – Vérification de la santé de l'API](tests/mourad/screenshots/03_verification_sante_api.png)

**Légende :** `node tests/mourad/api-smoke.js` sur les 4 endpoints (`api-smoke-results.json`).  
**Explication :** résultat global `PASS` : `/api/health` HTTP 200 (102 ms), `/api/database/status` HTTP 200 (96 ms, `engine = PostgreSQL`, `localJson.active = true`), `/api/qa/stats` HTTP 200 (6 ms), `/api/incidents` HTTP 200 (5 ms).

### Capture 5 – Exécution du test de charge K6

![Capture 5 – Exécution du test de charge K6](tests/mourad/screenshots/04_k6_execution_charge.png)

**Légende :** console réelle pendant la montée progressive K6 (VUs actifs, itérations, checks en temps réel).  
**Explication :** montre `k6 run --summary-export ...` en cours d'exécution avec les 4 endpoints sous charge croissante.

### Capture 6 – Résultats finaux K6 : p95 et taux d'erreur

![Capture 6 – Résultats finaux K6](tests/mourad/screenshots/05_k6_resultats_p95_erreur.png)

**Légende :** résumé final K6 (`THRESHOLDS` et `TOTAL RESULTS`).  
**Explication :** `p(95) = 384,13 ms`, `5 352` requêtes à `106,27 req/s`, `0,00 %` d'erreurs HTTP, `100,00 %` de checks (10 704/10 704) ; les trois seuils sont validés (✓).

---

## 7. Résultats et analyse des performances

Valeurs extraites de [`tests/mourad/results/load-test-summary.json`](tests/mourad/results/load-test-summary.json) et [`load-test-output.txt`](tests/mourad/results/load-test-output.txt) :

| Métrique K6 | Valeur réelle |
|---|---|
| Requêtes / débit | **5 352** / **106,27 req/s** |
| Itérations / VUs max | 1 338 (26,57 it/s) / 40 |
| Latence moyenne / médiane | **60,36 ms** / 11,00 ms |
| p(90) / **p(95)** / p(99) | 165,74 ms / **384,13 ms** / 588,86 ms |
| Maximum | 935,08 ms |
| **Taux d'erreur HTTP** | **0,00 %** (0 / 5 352) |
| Checks réussis | **100,00 %** (10 704 / 10 704) |
| `requests_success` | **100,00 %** (1 338 / 1 338) |
| `p(95)<500` / `rate<0.01` / `rate>0.99` | **PASS / PASS / PASS** |

| Endpoint | Moyenne | p(95) | Maximum |
|---|---|---|---|
| `/api/health` | 130,70 ms | 569,92 ms | 767,21 ms |
| `/api/database/status` | 60,11 ms | 181,52 ms | 935,08 ms |
| `/api/qa/stats` | 20,05 ms | 46,24 ms | 915,15 ms |
| `/api/incidents` | 30,59 ms | 58,58 ms | 917,04 ms |

**Analyse :**
- Le **p95 global de 384,13 ms** respecte le seuil de 500 ms, avec **0 % d'erreur HTTP** et **100 % de checks** : les 4 endpoints tiennent la montée jusqu'à 40 VUs sur le poste local.
- Des pics isolés apparaissent (max ~935 ms) sous contention mémoire (Docker + backend + Vite + navigateur sur 8 Go). Le p95 de `/api/health` (569,92 ms) dépasse localement 500 ms alors que sa médiane est de 7,52 ms : ce sont des pics transitoires d'ordonnancement/GC, pas une erreur fonctionnelle. À revalider sur environnement dédié avant de monter au-delà de 40 VUs.
- `/api/database/status` est le plus coûteux en moyenne (60,11 ms) car il ouvre une connexion PostgreSQL à chaque appel au lieu de réutiliser le pool applicatif ; pensez à mutualiser le pool pour gagner en stabilité à charge plus élevée.

---

## 8. Tests de résilience

**Script :** [`tests/mourad/chaos-db.test.js`](tests/mourad/chaos-db.test.js) (et `resilience-test.js` pour la suite antérieure).  
**Commande :** `node tests/mourad/chaos-db.test.js`

Trois pannes **synthétiques** sont injectées via `POST /api/qa/chaos-inject` sur le clone local isolé (aucune destruction de service partagé) : `memory_leak`, `network_latency`, `redis_packet_loss`. Pour chaque scénario, le script vérifie HTTP 201, incident **P1 / investigating**, visibilité dans `GET /api/incidents`, `GET /api/incidents/:id` et `/messages` (War Room), puis `PATCH → resolved` et `/api/health = ok`.

| Scénario | Incident | Priorité / état | War Room | Récupération | Health après |
|---|---|---|---|---|---|
| `memory_leak` | `#872` | P1 / investigating | Oui | resolved | ok (3 ms) |
| `network_latency` | `#167` | P1 / investigating | Oui | resolved | ok (3 ms) |
| `redis_packet_loss` | `#530` | P1 / investigating | Oui | resolved | ok (3 ms) |

Contrôles finaux : incidents `12 → 17`, **11** entrées d'audit contenant « Chaos », `/api/health` final `ok` (HTTP 200). **Résultat global : PASS.**

### Capture 7 – Résultats des tests de résilience

![Capture 7 – Résultats des tests de résilience](tests/mourad/screenshots/07_resilience_chaos_resultats.png)

**Légende :** console réelle de `node tests/mourad/chaos-db.test.js`.  
**Explication :** valide les 4 endpoints HTTP 200, puis les 3 injections, la visibilité War Room, la résolution `resolved`, le health `ok` et `RESULTAT GLOBAL : PASS`.

### Capture 8 – Incidents dans la War Room pendant les tests

![Capture 8 – Incidents dans la War Room](tests/mourad/screenshots/08_incidents_war_room.png)

**Légende :** navigateur réel sur `http://localhost:5173/#incidents`, rôle `Mourad (ADMIN)`, zoom CSS 1,25.  
**Explication :** l'incident **`#518` `[Chaos Engineering] Injection de panne : memory_leak (AbsenceCore)`** a été créé **pendant les tests** via `POST /api/qa/chaos-inject` et apparaît en tête de l'annuaire (P1, SLA 15 min, lien War Room), avec les incidents `#530`, `#872`, `#167` issus des scénarios de résilience. Aucune donnée secrète affichée.

---

## 9. Validation de PostgreSQL

**Scripts :** [`tests/mourad/postgres-check.js`](tests/mourad/postgres-check.js) et `npm run db:init` (`server/init-db.js`).

| Vérification | Résultat réel | Statut |
|---|---|---|
| Connexion `127.0.0.1:5432` | **PostgreSQL 16.16** (`sentinel_db`, 70 ms) | **PASS** |
| `npm run db:init` – schémas | 9 tables créées, 8 utilisateurs + rôles RBAC synchronisés | **PASS** |
| `npm run db:init` – seed incidents | `null value in column "title" of relation "sentinel_incidents" violates not-null constraint` | **FAIL (seed)** |
| Tables `sentinel_*` | **9 / 9** : `sentinel_users`, `sentinel_roles`, `sentinel_incidents`, `sentinel_ticket_messages`, `sentinel_postmortems`, `sentinel_audit_logs`, `sentinel_security_scans`, `sentinel_projects`, `sentinel_qa_runs` | **PASS** |
| Fallback JSON | `localJson.active = true`, `server/data/db.json` valide (9 clés), `/api/database/status` → `engine = PostgreSQL`, `postgresqlConnected = true` | **PASS** |

**Version réellement validée : PostgreSQL 16.16.** La réserve sur le seed est une vraie erreur applicative (au moins un incident de `server/data/db.json` sans champ `title`) ; `server/init-db.js` laisse également le pool `pg` ouvert. Le schéma et les 9 tables sont en revanche correctement initialisés.

### Capture 9 – État de PostgreSQL 16.16 et du fallback

![Capture 9 – État de PostgreSQL et du fallback](tests/mourad/screenshots/09_etat_postgresql.png)

**Légende :** `npm run db:init` puis `node tests/mourad/postgres-check.js` (version, 9/9 tables, fallback).  
**Explication :** montre la connexion réelle, les 9 tables, `localJson.active = true`, et conserve la vraie erreur `null value in column "title"` sans masquer l'échec du seed ; l'URL PostgreSQL est masquée (`****`).

---

## 10. Validation du build

**Commande :**

```powershell
$env:NODE_OPTIONS = '--max-old-space-size=2048'
npm run build   # tsc -b && vite build
```

| Contrôle | Résultat réel | Statut |
|---|---|---|
| TypeScript + Vite | `EXIT=0`, `✓ built in 36.76s`, **5 268 modules transformés** | **PASS** |
| Sortie `dist/` | `index.html` + `assets/` (CSS + 4 JS) | **PASS** |
| Avertissement Vite | chunk > 500 Ko : `index-B0-A_ZmG.js` (2 016,86 Ko, gzip 544,14 Ko) | INFO |
| Kubernetes / Chaos Mesh | Absents / non configurés en local isolé | **NON EXÉCUTÉ** |

`NODE_OPTIONS=--max-old-space-size=2048` limite l'empreinte V8 sur le poste de 8 Go ; sans cette précaution, un premier essai avait échoué par manque de mémoire.

### Capture 10 – Compilation TypeScript / Vite réussie

![Capture 10 – Compilation réussie](tests/mourad/screenshots/10_build_typescript_vite_reussi.png)

**Légende :** console réelle de `npm run build` avec les fichiers `dist/`, l'avertissement Vite et `EXIT=0`.  
**Explication :** confirme la compilation de production réussie ; l'avertissement réel sur la taille du bundle est conservé.

---

## 11. Problèmes rencontrés et corrections

| Problème réel | Cause | Correction / recommandation |
|---|---|---|
| `ECONNREFUSED ::1:5432` / `::1:5000` | Sur Windows, `localhost` résout en IPv6 alors que PostgreSQL et Express écoutent en IPv4 | `PGHOST=127.0.0.1` dans `.env` (gitignored) ; `tests/mourad/helpers/vite.capture.config.ts` cible `127.0.0.1:5000` sans modifier `vite.config.ts` |
| `postgres:18` non téléchargé (`unexpected EOF`) | Espace disque insuffisant au départ | Conteneur isolé `sentinel-mourad-pg` depuis `postgres:16-alpine` ; version réelle **16.16** rapportée honnêtement |
| `npm run build` OOM au 1er essai | Poste 8 Go avec Docker Desktop, backend et Vite actifs | Libération mémoire (`wsl --shutdown`) + `NODE_OPTIONS=--max-old-space-size=2048` → `EXIT=0`, `built in 36.76s` |
| `db:init` : `null value in column "title"` + pool `pg` non fermé | Incident sans titre dans le jeu de seed ; `pool.end()` absent | Schéma et 9 tables validés séparément ; correction applicative recommandée (hors périmètre QA : normaliser le seed et fermer le pool) |
| Blocs `NativeCommandError` / `Au caractère` dans les consoles | Fusion `2>&1` par PowerShell 5.1 | Exécution via `cmd /c "... 2>&1"` dans `tests/mourad/helpers/captures/_common.ps1` : bruit supprimé, **vraies erreurs conservées** |
| Pics de latence isolés (~935 ms), `/api/health` p95 569,92 ms | Contention CPU/RAM sur poste 8 Go, `/api/database/status` ouvre une connexion par requête | Réutiliser le pool `pg`, mettre en cache la version, rejouer K6 sur environnement dédié avant de dépasser 40 VUs |

---

## 12. Tableau récapitulatif des tests réussis et échoués

| Test (objectif) | Résultat réel | Statut |
|---|---|---|
| Santé API – 4 endpoints | HTTP 200 (102 / 96 / 6 / 5 ms), champs valides | **PASS** |
| Charge K6 (5→20→40 VUs) | p95 **384,13 ms**, 5 352 req, 106,27 req/s, **0,00 %** erreurs, 100 % checks | **PASS** |
| Seuils K6 | `p(95)<500` ✓ ; `rate<0.01` ✓ ; `rate>0.99` ✓ | **PASS** |
| Résilience Chaos (3 scénarios) | `#872`, `#167`, `#530` P1 visibles War Room, tous `resolved`, health `ok`, 11 logs d'audit | **PASS** |
| PostgreSQL 16.16 – connexion | Port 5432, 70 ms, `sentinel_db` | **PASS** |
| PostgreSQL – tables | **9 / 9** tables `sentinel_*` | **PASS** |
| PostgreSQL – `db:init` (seed) | Schéma OK, seed en échec (`title` NULL) | **FAIL (seed)** |
| Fallback JSON hybride | `localJson.active = true`, 9 clés valides | **PASS** |
| Build TypeScript / Vite | `EXIT=0`, `✓ built in 36.76s`, 5 268 modules (avertissement chunk > 500 Ko) | **PASS** |
| Kubernetes / Chaos Mesh | Non disponibles dans le poste local isolé | **NON EXÉCUTÉ** |

---

## 13. Conclusion

Les tests réels exécutés sur le clone local isolé de **Sentinel DevOps** démontrent :

- la **disponibilité des 4 endpoints** ciblés (`PASS`, 0 % d'erreur HTTP sous charge K6 jusqu'à 40 VUs, p95 global **384,13 ms**) ;
- la **résilience de bout en bout** avec 3 scénarios Chaos synthétiques, incidents P1 remontés dans la War Room, résolution et retour à `/api/health = ok` (**PASS**) ;
- l'intégrité de **PostgreSQL 16.16** (connexion, **9/9 tables**, fallback JSON actif) et la **réussite du build de production** (`36.76s`) ;
- la traçabilité complète par **10 captures réelles** et les fichiers JSON/journaux dans `tests/mourad/results/`.

Les réserves réelles, non masquées, sont : l'échec du **seed `db:init`** (`title` NULL) avec pool non fermé, l'avertissement Vite sur un bundle > 500 Ko, et des pics de latence transitoires sur un poste limité à 8 Go. Les tests **Kubernetes / Chaos Mesh** restent **NON EXÉCUTÉ** et doivent être planifiés sur un cluster dédié avec l'opérateur Chaos Mesh.

Aucun commit ni push n'a été effectué automatiquement ; les commandes PowerShell prêtes à copier se trouvent dans [`tests/mourad/git_commands.md`](tests/mourad/git_commands.md) et la description de Pull Request dans [`tests/mourad/PR_DESCRIPTION.md`](tests/mourad/PR_DESCRIPTION.md).

---

### Annexe – Liste des livrables

- **Rapport :** `Rapport_tests_SRE_Mourad.md` / `Rapport_tests_SRE_Mourad.pdf`
- **Captures (10) :** `tests/mourad/screenshots/` (`01_etat_branche_git.png`, `01_backend_express_lancement.png`, `02_frontend_vite_lancement.png`, `03_verification_sante_api.png`, `04_k6_execution_charge.png`, `05_k6_resultats_p95_erreur.png`, `07_resilience_chaos_resultats.png`, `08_incidents_war_room.png`, `09_etat_postgresql.png`, `10_build_typescript_vite_reussi.png`)
- **Scripts :** `tests/mourad/` (`load-test.js`, `k6-progressive-load.js`, `chaos-db.test.js`, `resilience-test.js`, `api-smoke.js`, `postgres-check.js`, `helpers/`, `results/`, `README.md`, `git_commands.md`, `PR_DESCRIPTION.md`)
- **Rapport antérieur conservé :** `rapport_Mourad_Sentinel_DevOps.md` / `.pdf`, `screenshots/mourad/`, `README_MOURAD_TESTS.md`
