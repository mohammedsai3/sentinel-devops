# Rapport des tests de performance et de résilience – Sentinel DevOps

---

## Page de garde

| Champ | Valeur |
|---|---|
| **Nom** | Mourad |
| **Projet** | Sentinel DevOps (`sentinel-devops`) |
| **Rôle** | SRE / Testing Performance & Résilience |
| **Branche Git** | `qa/mourad-tests-perf-chaos` |
| **Date** | 23 décembre 2026 |
| **Environnement** | Local isolé (clone local, backend `127.0.0.1:5000`, PostgreSQL **16.16** local en conteneur Docker, Vite `localhost:5173`) |
| **Dépôt source** | `https://github.com/mohammedsai3/sentinel-devops.git` (commit `9c14951`) |
| **Preuves** | 9 captures d'écran réelles, mesures JSON dans `tests/mourad/results/`, scripts reproductibles dans `tests/mourad/` |

> *Aucune simulation destructive n'a été exécutée sur un environnement partagé. Aucun secret, mot de passe ni clé API n'apparaît dans les captures ni dans ce rapport. Aucun push direct sur `main` n'a été effectué.*

---

## Table des matières

1. [Introduction](#1-introduction)
2. [Présentation du projet](#2-présentation-du-projet)
3. [Objectifs de ma mission](#3-objectifs-de-ma-mission)
4. [Environnement et outils utilisés](#4-environnement-et-outils-utilisés)
5. [Architecture de la solution](#5-architecture-de-la-solution)
6. [Réalisation des tests de performance K6](#6-réalisation-des-tests-de-performance-k6)
7. [Tests de résilience](#7-tests-de-résilience)
8. [Tests PostgreSQL (version 16.16)](#8-tests-postgresql-version-1616)
9. [Validation du build et de l'infrastructure](#9-validation-du-build-et-de-linfrastructure)
10. [Tableau récapitulatif des tests](#10-tableau-récapitulatif-des-tests)
11. [Analyse des résultats et explication des FAIL](#11-analyse-des-résultats-et-explication-des-fail)
12. [Problèmes rencontrés et solutions](#12-problèmes-rencontrés-et-solutions)
13. [Conclusion](#13-conclusion)
14. [Annexe : captures d'écran réelles](#14-annexe-captures-décran-réelles)

---

## 1. Introduction

Ce rapport documente les tests de performance, de résilience et d'intégrité de base de données réalisés sur le projet collaboratif **Sentinel DevOps** dans le cadre de la mission SRE / Testing Performance & Résilience. Tous les résultats présentés proviennent d'exécutions réelles effectuées sur un **clone local isolé** du dépôt, sur la branche dédiée `qa/mourad-tests-perf-chaos`, sans modification des fonctionnalités des coéquipiers et sans push direct sur `main`.

L'objectif est de fournir des mesures vérifiables (latences, percentiles p95, taux de réussite et d'erreur, débit, comportement face aux pannes simulées, état PostgreSQL et mode fallback, validation du build) et d'identifier les goulots d'étranglement réels avant toute montée en charge sur un environnement partagé.

## 2. Présentation du projet

**Sentinel DevOps** est une plateforme collaborative DevSecOps propulsée par le moteur d'inférence Groq LPU, avec une architecture front-end React 19 / Vite 6 et un backend Express 5 exposant des API REST pour la gestion des utilisateurs, des rôles RBAC, des incidents et War Room, des post-mortems, de la piste d'audit et des analyses IA. La persistance est **hybride** : PostgreSQL **16.16** (9 tables `sentinel_*`) avec repli vers un magasin JSON persistant (`server/data/db.json`).

Éléments vérifiés dans le dépôt cloné :

- `package.json` : nom `sentinel-devops`, version `1.0.0`, type `module`, scripts `dev`, `server`, `db:init`, `dev:all`, `build`, `preview` ; dépendances principales `express@^5.3.0`, `cors`, `pg@^8.23.1`, `dotenv`, `react@^19.0.0`, `jspdf`, `vite@^6.2.0`, `typescript@^5.7.3`.
- `server/index.js` : backend Express (port 5000), endpoints `/api/health` (version 2.8.0), `/api/telemetry`, `/api/database/status`, `/api/incidents`, `/api/qa/chaos-inject`, `/api/audit-logs`, etc.
- `server/pgDatabase.js` et `server/init-db.js` : schéma PostgreSQL de 9 tables `sentinel_*` et mode hybride avec persistance JSON (`server/data/db.json`).
- `src/` : cockpits par rôle (Dev, SecOps, QA, Admin/SRE), pages « Annuaire Central des Incidents » (`#incidents`) et « Détail Ticket & War Room » (`#ticket-detail`).

**Capture 1 – Structure du projet**

![Capture 1 : structure du projet](screenshots/mourad/01_structure_projet.png)

*Légende : Capture réelle de la console listant la structure du dépôt `sentinel-devops` et le contenu effectif de `package.json` (scripts et dépendances clés).*  
*Explication : Confirme que l'analyse porte bien sur Sentinel DevOps (Node/Express + React/Vite + `pg`) et que les commandes `npm run build` et `npm run db:init` existent.*

**Capture 2 – Branche Git utilisée**

![Capture 2 : branche Git](screenshots/mourad/02_branche_git.png)

*Légende : Capture réelle du statut Git (`git branch --show-current`, `git status --short --branch`, `git branch -a`, `git log --oneline -4`, `git remote -v`).*  
*Explication : Atteste du travail sur la branche dédiée `qa/mourad-tests-perf-chaos`, sans modification directe de `main`.*

## 3. Objectifs de ma mission

1. **Performance K6** : vérifier l'API backend sous charge progressive, mesurer le temps de réponse, le percentile p95, le taux de réussite et le taux d'erreur.
2. **Résilience** : injecter des pannes simulées dans un environnement local isolé via `/api/qa/chaos-inject`, vérifier la remontée dans la War Room et le retour à la normale.
3. **PostgreSQL** : vérifier la connexion (port 5432), l'initialisation des 9 tables, et le mode fallback hybride JSON.
4. **Build et infrastructure** : exécuter `npm run build`, contrôler le résultat et les composants d'infrastructure disponibles localement.
5. **Livrables** : scripts reproductibles dans `tests/mourad/`, 9 captures réelles dans `screenshots/mourad/`, README de reproduction et rapport PDF/MD.

## 4. Environnement et outils utilisés

| Composant | Version / détail réel | Rôle |
|---|---|---|
| Système | Windows 11, 8 Go RAM, écran 1920×1080, Node.js v22 / npm 10.9.0 | Exécution locale |
| Backend | Express 5.3.0 (`server/index.js`), `127.0.0.1:5000` | Cible des tests |
| Frontend | Vite 6.4.4 + React 19, `localhost:5173` (proxy `/api` → `127.0.0.1:5000`) | Interface War Room |
| K6 | `k6.exe` v2.4.0 (windows/amd64, Go 1.26.11), hors dépôt | Tests de charge |
| PostgreSQL | PostgreSQL **16.16** (image Docker `postgres:16-alpine`), `127.0.0.1:5432`, base `sentinel_db`, conteneur isolé `sentinel-mourad-pg` (limite 512 Mo) | Tests BDD (version réelle, non 18) |
| Docker | Moteur 29.8.1 | Isolation du conteneur PostgreSQL |
| Python | 3.12.9 + Pillow (`PIL.ImageGrab`) | Captures console réelles |
| Rapport | ReportLab 5.2.0 / python-docx 1.2.0 | Génération PDF / version modifiable |

**Capture 3 – Lancement du backend**

![Capture 3 : lancement du backend](screenshots/mourad/03_lancement_backend.png)

*Légende : Capture réelle de la console au démarrage de `node server/index.js` sur le port 5000.*  
*Explication : Confirme le démarrage effectif du backend Express, la configuration PostgreSQL locale (`127.0.0.1:5432`, secret masqué) et l'URL de health check. Le endpoint `/api/health` répond `ok` (version 2.8.0).*

## 5. Architecture de la solution

```text
  [ 1. Interface Web – War Room : localhost:5173 (Vite 6.4.4 + React 19) ]
      Rôles SSO locaux : Dev, SecOps, QA, Admin SRE | vues #incidents, #ticket-detail
                              │  /api/* via proxy Vite (127.0.0.1:5000)
                              ▼
  [ 2. Backend Express 5.3.0 : 127.0.0.1:5000 (server/index.js) ]
      /api/health · /api/database/status · /api/incidents · /api/qa/chaos-inject · /api/audit-logs
              │ driver pg (Pool)                        │ repli hybride
              ▼                                         ▼
  [ 3a. PostgreSQL 16.16 : 127.0.0.1:5432 ]   [ 3b. Magasin JSON persistant ]
      sentinel_db · 9 tables sentinel_*          server/data/db.json (9 clés)
      conteneur sentinel-mourad-pg               localJson.active = true
              │                                         │
              └──────────────► Mode hybride ◄───────────┘
                              ▲
      [ 4. Outils QA Mourad : k6-progressive-load.js · resilience-test.js · postgres-check.js ]
```

Le endpoint `/api/database/status` interroge PostgreSQL à chaque appel (`testPgConnection()`) et retourne `engine = "PostgreSQL"` si la connexion réussit, sinon `engine = "JSON Persistent Store"` avec `localJson.active = true` (fallback). Les pannes de résilience sont **synthétiques** : `POST /api/qa/chaos-inject` crée un incident P1 en base et une entrée d'audit, sans altérer le processus ni les ressources de l'hôte.

## 6. Réalisation des tests de performance K6

### 6.1 Protocole de charge progressive

Script : `tests/mourad/k6-progressive-load.js`. Chaque itération appelle `GET /api/health`, `GET /api/database/status` et `GET /api/incidents`, puis applique `sleep(0.5)` (3 requêtes/itération). Seuils (`thresholds`) : `p(95) < 500 ms`, `http_req_failed < 1 %`, `requests_success > 99 %`.

| Phase | Durée | VUs cibles | Endpoints appelés |
|---|---:|---:|---|
| Montée douce | 10 s | 10 | `/api/health`, `/api/database/status`, `/api/incidents` |
| Charge nominale | 20 s | 50 | idem |
| Montée soutenue | 20 s | 100 | idem |
| Descente | 10 s | 0 | arrêt progressif |

Deux exécutions réelles de 60 s ont été effectuées :
- **Exécution 1 (diagnostic)** : backend démarré avec `PGHOST=localhost` résolu en `::1`, PostgreSQL injoignable → moteur `JSON Persistent Store`.
- **Exécution 2 (référence)** : backend redémarré avec `PGHOST=127.0.0.1`, PostgreSQL 16.16 connecté → moteur `PostgreSQL`.

### 6.2 Résultats réels K6

| Métrique | Exécution 1 (fallback JSON, `::1` refusé) | Exécution 2 (référence, PostgreSQL 16.16) |
|---|---:|---:|
| VUs maximum | 100 | 100 |
| Requêtes HTTP totales | 5 013 | **8 019** |
| Débit moyen | 82,87 req/s | **132,85 req/s** |
| Itérations complétées | 1 671 (27,62 it/s) | 2 673 (44,28 it/s) |
| **Temps de réponse moyen** | **369,39 ms** | **165,11 ms** |
| Temps de réponse médian | 166,26 ms | 58,19 ms |
| p(90) | 976,10 ms | 524,51 ms |
| **p(95)** | **1 586,36 ms** | **675,32 ms** |
| p(99) | 2 564,53 ms | 897,78 ms |
| Maximum | 3 057,86 ms | 1 101,12 ms |
| `/api/health` moyenne / p95 | 183,87 / 531,87 ms | 166,16 / 467,51 ms |
| `/api/database/status` moyenne / p95 | 782,68 / 2 429,48 ms | 261,83 / 824,98 ms |
| **Taux d'erreur HTTP (`http_req_failed`)** | **0,00 % (0 / 5 013)** | **0,00 % (0 / 8 019)** |
| **Taux de réussite des checks** | **99,20 % (11 604 / 11 697)** | **99,40 % (18 599 / 18 711)** |
| Taux de réussite combiné (`requests_success`) | 94,43 % | 95,80 % (2 561 / 2 673) |
| Seuil `p(95) < 500 ms` | **FAIL** (1 586,36 ms) | **FAIL** (675,32 ms, +175,32 ms) |
| Seuil `http_req_failed < 1 %` | PASS | PASS |
| Seuil `requests_success > 99 %` | FAIL (94,43 %) | **FAIL** (95,80 %) |

**Comparatif visuel (graphique intégré au PDF)** : latences moyenne, médiane, p90, p95 et p99 des deux exécutions, ainsi que le débit (req/s) et le taux de réussite des checks.

**Capture 4 – Exécution du test K6**

![Capture 4 : exécution du test K6](screenshots/mourad/04_execution_k6.png)

*Légende : Capture réelle de la console K6 pendant la montée en charge progressive (VUs actifs, itérations et statistiques en temps réel).*  
*Explication : Montre le lancement effectif de `k6 run` contre le backend local avec export vers `tests/mourad/results/k6-summary.json`.*

**Capture 5 – Résultats finaux K6**

![Capture 5 : résultats K6](screenshots/mourad/05_resultats_k6.png)

*Légende : Capture réelle du résumé final K6 (`http_req_duration`, `http_reqs`, `checks`, `iterations`, `vus`).*  
*Explication : Constate les mesures réelles de l'exécution de référence : 8 019 requêtes, 132,85 req/s, p95 = 675,32 ms, 0,00 % d'erreurs HTTP et 99,40 % de checks réussis. Le message réel `level=error msg="thresholds on metrics 'http_req_duration, requests_success' have been crossed"` est conservé et expliqué en section 11.*

## 7. Tests de résilience

### 7.1 Protocole

Script : `tests/mourad/resilience-test.js`, exécuté sur le clone local isolé. Trois pannes **synthétiques** injectées via `POST /api/qa/chaos-inject` : `memory_leak`, `network_latency`, `redis_packet_loss`. Pour chaque scénario, le script vérifie :

1. Réponse HTTP 201, `success = true`, incident P1 en statut `investigating` avec titre `[Chaos Engineering]`.
2. Remontée dans la War Room : `GET /api/incidents/:id` = 200, présence dans `GET /api/incidents`, `GET /api/incidents/:id/messages` = 200.
3. Retour à la normale : `PATCH /api/incidents/:id` → `resolved`, puis `GET /api/health` → `ok`.

### 7.2 Résultats réels

| Scénario | Incident War Room | Priorité / état | Visible War Room | Latence injection | Récupération | `/api/health` après |
|---|---|---|---|---:|---|---|
| `memory_leak` (AbsenceCore) | `#436` | P1 / `investigating` | Oui | 219 ms | `resolved` (10 ms) | `ok` (2 ms) |
| `network_latency` (Sentinel-Gateway) | `#319` | P1 / `investigating` | Oui | 13 ms | `resolved` (8 ms) | `ok` (2 ms) |
| `redis_packet_loss` (Sentinel-Cache) | `#414` | P1 / `investigating` | Oui | 10 ms | `resolved` (8 ms) | `ok` (2 ms) |

Contrôles complémentaires : incidents avant = 12, après = 15 ; entrées d'audit contenant « Chaos » = 9 ; `/api/health` final = 200 `ok`. **Résultat global : PASS.**

**Capture 6 – Résultats des trois scénarios de résilience**

![Capture 6 : résultats des tests de résilience](screenshots/mourad/06_resultats_resilience.png)

*Légende : Capture réelle de la console affichant les trois injections Chaos, les identifiants d'incidents P1 et les confirmations de récupération.*  
*Explication : Valide la chaîne complète injection → incident P1 → War Room → résolution → retour à `ok`.*

**Capture 9 – Interface War Room avec incident créé pendant les tests**

![Capture 9 : interface War Room](screenshots/mourad/09_interface_war_room.png)

*Légende : Capture réelle de l'interface Sentinel DevOps (annuaire central `#incidents`, rôle Mourad ADMIN) prise pendant les tests.*  
*Explication : L'incident `#198` « [Chaos Engineering] Injection de panne : memory_leak (AbsenceCore) », créé pendant les tests via `POST /api/qa/chaos-inject`, apparaît en tête de liste avec sa priorité P1, son SLA et son lien War Room. Les incidents issus des trois scénarios de résilience (`#436`, `#319`, `#414`) sont également visibles. Aucune donnée secrète affichée.*

## 8. Tests PostgreSQL (version 16.16)

### 8.1 Connexion, initialisation et tables

Script : `tests/mourad/postgres-check.js`, après `npm run db:init`.

| Vérification | Résultat réel | Statut |
|---|---|---|
| Connexion `127.0.0.1:5432` (`sentinel_db`, `postgres`) | 50 ms ; `PostgreSQL 16.16 on x86_64-pc-linux-musl` | PASS |
| `npm run db:init` | Connexion serveur OK, base existante, 9 schémas créés, 8 utilisateurs et rôles RBAC synchronisés | **FAIL (seed)** |
| Tables `sentinel_*` | **9 / 9** : `sentinel_audit_logs`, `sentinel_incidents`, `sentinel_postmortems`, `sentinel_projects`, `sentinel_qa_runs`, `sentinel_roles`, `sentinel_security_scans`, `sentinel_ticket_messages`, `sentinel_users` | PASS |
| Mode fallback JSON | `localJson.active = true`, `server/data/db.json` valide (9 clés : `users`, `roles`, `incidents`, `ticket_messages`, `post_mortems`, `audit_logs`, `security_vault`, `qa_tests`, `telemetry`) | PASS |
| Bascule observée | `engine = "JSON Persistent Store"` avant correction `PGHOST=localhost` (`::1:5432` refusé), puis `engine = "PostgreSQL"` après `PGHOST=127.0.0.1` | PASS |

Réserve réelle sur `npm run db:init` : le seed des incidents échoue avec `null value in column "title" of relation "sentinel_incidents" violates not-null constraint` (au moins un incident de `db.json` n'a pas de `title`), et le processus ne se termine pas seul car le pool `pg` reste ouvert. L'initialisation du schéma et des 9 tables réussit néanmoins. **Version réellement utilisée : PostgreSQL 16.16** (image `postgres:16-alpine` ; l'image `postgres:18` n'a pas pu être téléchargée faute d'espace disque).

**Capture 7 – Vérification PostgreSQL 16.16 et des 9 tables**

![Capture 7 : vérification PostgreSQL](screenshots/mourad/07_verification_postgresql.png)

*Légende : Capture réelle de `npm run db:init` puis `node tests/mourad/postgres-check.js` (version PostgreSQL 16.16, 9/9 tables, fallback actif).*  
*Explication : Atteste de la connexion réelle, de l'initialisation du schéma et du mode hybride ; la vraie erreur de seed « null value in column "title" » est conservée et les mots de passe sont masqués.*

## 9. Validation du build et de l'infrastructure

### 9.1 Build

Commande : `npm run build` (`tsc -b && vite build`), exécutée avec `NODE_OPTIONS=--max-old-space-size=2048` pour limiter l'empreinte V8 sur le poste de 8 Go.

**Résultat : PASS (`EXIT=0`, `✓ built in 26.13s`)** — `tsc -b` sans erreur, **5 268 modules transformés**, 6 fichiers générés dans `dist/` :

| Fichier `dist/` | Taille | Gzip |
|---|---:|---:|
| `index.html` | 1,49 Ko | 0,88 Ko |
| `assets/index-CYDDkMK4.css` | 108,14 Ko | 15,16 Ko |
| `assets/index-B0-A_ZmG.js` | 2 016,86 Ko | 544,14 Ko |
| `assets/html2canvas.esm-QH1iLAAe.js` | 202,38 Ko | 48,04 Ko |
| `assets/index.es-DObg6xdG.js` | 159,74 Ko | 53,54 Ko |
| `assets/purify.es-BhqXAQOW.js` | 29,97 Ko | 11,70 Ko |

Avertissement réel de Vite : un chunk dépasse 500 Ko après minification (`index-B0-A_ZmG.js`, 2 016,86 Ko) ; piste d'optimisation par découpage dynamique (`manualChunks` / `import()`).

**Capture 8 – Résultat du build**

![Capture 8 : résultat du build](screenshots/mourad/08_resultat_build.png)

*Légende : Capture réelle de la console validant `npm run build` (compilation TypeScript + bundle Vite) et listant les fichiers produits dans `dist/`.*  
*Explication : Confirme que la compilation de production aboutit (`EXIT=0`, `built in 26.13s`) et que le bundle est effectivement généré sur le poste.*

### 9.2 Composants d'infrastructure disponibles

| Composant | État réel local | Statut |
|---|---|---|
| Backend Express (`node server/index.js`) | `/api/health` = 200 `ok` (version 2.8.0) | PASS |
| Frontend Vite (`npm run dev`) | `localhost:5173`, interface War Room accessible | PASS |
| Docker / conteneur PostgreSQL | `sentinel-mourad-pg` (`postgres:16-alpine`, 512 Mo), `127.0.0.1:5432` | PASS |
| Kubernetes / Chaos Mesh / Prometheus | Aucun cluster K8s ni opérateur Chaos Mesh déployé dans cet environnement local ; les tests Chaos sont réalisés via `/api/qa/chaos-inject` | **NON EXÉCUTÉ** |

## 10. Tableau récapitulatif des tests

| Nom du test | Objectif | Résultat attendu | Résultat obtenu | Statut |
|---|---|---|---|---|
| Charge K6 – exécution 2 (référence, PostgreSQL 16.16) | Montée 10→50→100 VUs sur 60 s | p95 < 500 ms, `requests_success` > 99 %, erreurs < 1 % | p95 = 675,32 ms ; 8 019 req ; 132,85 req/s ; 0,00 % erreurs HTTP ; 99,40 % checks ; 95,80 % `requests_success` | **FAIL** (p95 et `requests_success`) |
| Charge K6 – exécution 1 (diagnostic fallback) | Mesurer l'impact d'une BDD injoignable | p95 < 500 ms | p95 = 1 586,36 ms ; 0 erreur HTTP ; 82,87 req/s | **FAIL** (diagnostic) |
| Mesure du temps de réponse | Latence moyenne et médiane | < 500 ms en moyenne | 165,11 ms moyenne, 58,19 ms médiane (référence) | **PASS** |
| Taux de réussite / d'erreur | Disponibilité fonctionnelle | ≥ 99 % checks, < 1 % erreurs HTTP | 99,40 % checks, 0,00 % erreurs HTTP | **PASS** |
| Résilience – 3 scénarios Chaos | Injection, War Room, récupération | 3 incidents P1 visibles puis `resolved`, health `ok` | `#436`, `#319`, `#414` P1 visibles, 9 logs d'audit, tous `resolved`, health `ok` (2 ms) | **PASS** |
| PostgreSQL – connexion | Port 5432, version | Connexion établie | 50 ms, **PostgreSQL 16.16**, base `sentinel_db` | **PASS** |
| PostgreSQL – initialisation (`npm run db:init`) | Créer schéma et données | 9 tables + seed complet | 9 tables créées, 8 users + rôles synchronisés ; seed incidents en échec (`title` NULL) | **FAIL** (seed) |
| PostgreSQL – tables existantes | 9 tables `sentinel_*` | 9 / 9 | 9 / 9 | **PASS** |
| Mode fallback hybride | Persistance JSON active | `localJson.active = true` | `true`, `db.json` valide ; bascule observée vers `JSON Persistent Store` | **PASS** |
| Build (`npm run build`) | Compilation TS + bundle Vite | Sortie `dist/` sans erreur | `EXIT=0`, `✓ built in 26.13s`, 5 268 modules, 6 fichiers dans `dist/` (avertissement chunk > 500 Ko) | **PASS** |
| Infrastructure K8s / Chaos Mesh | Monitoring pods K8s | Cluster disponible | Absent de l'environnement local isolé | **NON EXÉCUTÉ** |

## 11. Analyse des résultats et explication des FAIL

### 11.1 Faits marquants

1. **Impact de la correction PostgreSQL** : le passage de `PGHOST=localhost` (résolu en `::1`, connexion refusée) à `PGHOST=127.0.0.1` réduit le p95 de **1 586,36 ms à 675,32 ms** (−57,4 %), le temps moyen de **369,39 ms à 165,11 ms** (−55,3 %) et fait passer le débit de **82,87 à 132,85 req/s** (+60,3 %). Le endpoint `/api/database/status` reste le plus coûteux (p95 824,98 ms contre 467,51 ms pour `/api/health`), car il ouvre une nouvelle connexion PostgreSQL à chaque requête au lieu de réutiliser le pool applicatif.
2. **Disponibilité sous charge** : 0,00 % d'erreur HTTP sur 8 019 requêtes, 2 673 itérations complétées sans interruption et 99,40 % de checks réussis : le service se dégrade en latence mais reste disponible.
3. **Résilience validée** : les trois injections synthétiques ont systématiquement produit un incident P1 visible dans la War Room, une trace d'audit, puis une résolution sans perte de disponibilité du health check (2 ms après récupération).
4. **Intégrité BDD** : les 9 tables attendues sont présentes et le fallback JSON hybride reste opérationnel. Le défaut de seed des incidents (`title` NULL) et la non-terminaison de `init-db.js` sont des anomalies réelles à corriger côté application.

### 11.2 Explication détaillée des tests FAIL et solutions proposées

| Test FAIL / anomalie | Cause réelle identifiée | Solution proposée |
|---|---|---|
| **K6 : p95 = 675,32 ms > 500 ms** et **`requests_success` = 95,80 % < 99 %** (112 checks en échec sur 18 711, latences individuelles > 500 ms) | `/api/database/status` établit une nouvelle connexion PostgreSQL à chaque requête (p95 824,98 ms, max 1 101,12 ms), ce qui sature le driver/pool lors de la montée à 100 VUs et fait échouer les checks de latence | Réutiliser le pool `pg` applicatif dans `/api/database/status` ; mettre en cache la vérification de version (TTL 5–10 s) ; ajouter timeout et circuit breaker ; rejouer le test K6 à 100 VUs |
| **K6 exécution 1 (diagnostic) : p95 = 1 586,36 ms** | `PGHOST=localhost` résolu en IPv6 `::1` alors que le conteneur PostgreSQL écoute sur `127.0.0.1` → bascule systématique vers le fallback JSON (chaque appel tente une connexion qui échoue) | Forcer `PGHOST=127.0.0.1` dans `.env` et documenter le piège IPv6 (corrigé pour l'exécution 2) |
| **`npm run db:init` : seed des incidents en échec**, processus non terminé | Contrainte NOT NULL violée : `null value in column "title" of relation "sentinel_incidents"` (au moins un incident de `server/data/db.json` sans `title`) ; pool `pg` laissé ouvert en fin de script | Valider/normaliser les données de seed (titre par défaut ou filtrage) dans `server/init-db.js`, puis appeler `pool.end()` en fin d'exécution (hors périmètre de modification applicative de cette mission) |
| **Build : premier essai en échec (OOM / StackOverflow)** | Poste à 8 Go avec Docker Desktop et Vite dev actifs, heap V8 par défaut trop élevé | Libération mémoire + `NODE_OPTIONS=--max-old-space-size=2048` → build validé (`EXIT=0`, 26,21 s). À long terme : découper le bundle (`index-B0-A_ZmG.js` = 2 016,86 Ko > 500 Ko) |

## 12. Problèmes rencontrés et solutions

| Problème réel | Cause identifiée | Solution appliquée / recommandation |
|---|---|---|
| `ECONNREFUSED ::1:5432` malgré conteneur PostgreSQL actif | `localhost` résolu en IPv6 `::1` alors que le conteneur expose `127.0.0.1` | `PGHOST=127.0.0.1` dans `.env` (documenté dans `tests/mourad/README.md`) |
| Image `postgres:18` non téléchargeable (`unexpected EOF`) | Espace disque C: très réduit au départ | Réutilisation de l'image locale `postgres:16-alpine` ; version réelle (**16.16**) reportée sans ambiguïté |
| `npm run db:init` : `null value in column "title"` et processus qui ne sort pas | Donnée incident sans `title` dans `server/data/db.json` ; pool `pg` non fermé | Schéma et 9 tables validés séparément ; correction recommandée côté application |
| `npm run build` interrompu par `JavaScript heap out of memory` (EXIT 134) puis `StackOverflowException` | Mémoire / stack V8 insuffisantes sur le poste (8 Go, Docker Desktop et Vite dev actifs) | Libération mémoire (arrêt Docker Desktop et Vite dev, nettoyage cache npm/PR Docker) puis `NODE_OPTIONS=--max-old-space-size=2048` : **build validé (`EXIT=0`, 26,21 s)** |
| Onglet navigateur Chrome « out of memory » (WebGL/Three.js) | Charge mémoire du poste | Chargement différé puis capture réelle de l'interface `#incidents` ( War Room ) après libération mémoire |
| Proxy Vite `ECONNREFUSED ::1:5000` | `vite.config.ts` cible `localhost` (IPv6 `::1`) | Configuration de capture isolée `tests/mourad/helpers/vite.capture.config.ts` ciblant `127.0.0.1:5000`, sans modifier `vite.config.ts` du projet |
| Blocs « NativeCommandError » dans les premières captures | Fusion `2>&1 | Tee-Object` par PowerShell | Exécution via `cmd /c "... 2>&1"` et flux en temps réel : suppression du bruit PowerShell, **conservation intégrale des vraies erreurs** (K6, SQL, Vite) |

## 13. Conclusion

Les tests menés sur le clone local isolé de **Sentinel DevOps** confirment la disponibilité fonctionnelle du backend sous charge (0,00 % d'erreur HTTP, 99,40 % de checks réussis à 100 VUs), l'efficacité de la chaîne de remontée d'incidents dans la War Room avec retour à la normale sur les trois scénarios Chaos, l'intégrité des 9 tables **PostgreSQL 16.16** et du mode fallback hybride, ainsi que la réussite du build de production (bundle généré dans `dist/`).

Le point d'attention majeur reste la latence **p95 de 675,32 ms** et le taux `requests_success` de **95,80 %** à 100 VUs, au-dessus des seuils visés, principalement dus à `/api/database/status`. Les optimisations prioritaires sont la réutilisation du pool `pg` pour cet endpoint, la correction du seed `db:init` et le découpage du bundle Vite. Les composants **Kubernetes / Chaos Mesh**, non disponibles dans cet environnement local, restent **NON EXÉCUTÉ** et à valider sur un environnement dédié. Aucune modification fonctionnelle des coéquipiers ni push direct sur `main` n'a été effectué.

## 14. Annexe : captures d'écran réelles

Toutes les captures ont été prises pendant l'exécution des tests, sont numérotées et intégrées aux sections correspondantes du rapport PDF :

| N° | Fichier | Contenu |
|---:|---|---|
| 1 | `screenshots/mourad/01_structure_projet.png` | Structure du projet et `package.json` |
| 2 | `screenshots/mourad/02_branche_git.png` | Branche Git `qa/mourad-tests-perf-chaos` |
| 3 | `screenshots/mourad/03_lancement_backend.png` | Lancement du backend Express |
| 4 | `screenshots/mourad/04_execution_k6.png` | Exécution du test K6 en cours |
| 5 | `screenshots/mourad/05_resultats_k6.png` | Résultats finaux K6 (p95, débit, erreurs, seuils FAIL) |
| 6 | `screenshots/mourad/06_resultats_resilience.png` | Résultats des trois scénarios de résilience |
| 7 | `screenshots/mourad/07_verification_postgresql.png` | Vérification PostgreSQL 16.16, 9/9 tables et fallback |
| 8 | `screenshots/mourad/08_resultat_build.png` | Résultat du build npm (`EXIT=0`) |
| 9 | `screenshots/mourad/09_interface_war_room.png` | Interface War Room avec incident `#198` `[Chaos Engineering]` créé pendant les tests |

---

*Rapport généré à partir des mesures réelles enregistrées dans `tests/mourad/results/`.*
