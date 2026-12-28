# Tests de performance et de résilience – Mourad (Sentinel DevOps)

Branche dédiée : `qa/mourad-tests-perf-chaos`  
Rôle : SRE / Testing Performance & Résilience  
Environnement : **local isolé uniquement** (clone local, backend `127.0.0.1:5000`, PostgreSQL local en conteneur Docker isolé). Aucune simulation destructive sur un environnement partagé.

## 1. Prérequis

- Node.js 22+ et npm
- Git
- [K6](https://grafana.com/docs/k6/latest/set-up/install-k6/) (`k6 version` ≥ 0.50 ; validé avec v2.4.0)
- Docker (uniquement pour démarrer une instance PostgreSQL locale isolée)
- Python 3.12 + Pillow (uniquement pour reprises d'écran réelles `helpers/capture_terminal.py`)

## 2. Mise en place

```bash
git clone https://github.com/mohammedsai3/sentinel-devops.git
cd sentinel-devops
git checkout -b qa/mourad-tests-perf-chaos
npm ci
Copy-Item .env.example .env   # Windows ; cp .env.example .env sur Linux/macOS
```

Dans `.env`, renseigner **au minimum** la connexion PostgreSQL locale (ne jamais committer `.env`, ne jamais mettre de secret dans les captures) :

```env
PORT=5000
PGHOST=127.0.0.1
PGPORT=5432
PGUSER=postgres
PGPASSWORD=<mot_de_passe_local>
PGDATABASE=sentinel_db
```

> **Note IPv6 (Windows)** : utiliser `127.0.0.1` et non `localhost`, car `localhost` peut résoudre vers `::1` alors que le conteneur n'écoute que sur IPv4.

Instance PostgreSQL locale isolée (si aucune instance n'est disponible sur le port 5432) :

```bash
docker run -d --name sentinel-mourad-pg \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=<mot_de_passe_local> \
  -e POSTGRES_DB=sentinel_db -p 127.0.0.1:5432:5432 --memory=512m postgres:16-alpine
```

Initialisation du schéma :

```bash
npm run db:init
```

> `server/init-db.js` laisse le pool `pg` ouvert : le processus peut ne pas se terminer seul après l'initialisation. Interrompre avec `Ctrl+C` une fois les messages d'initialisation affichés. Ce comportement est signalé dans le rapport.

## 3. Démarrage de l'application (2 terminaux)

```bash
# Terminal 1 – backend Express (port 5000)
node server/index.js

# Terminal 2 – frontend Vite (port 5173)
npm run dev
# Sur Windows, si le proxy /api échoue avec ECONNREFUSED ::1:5000,
# utiliser la configuration de capture isolée (ne modifie pas vite.config.ts) :
# npm run dev -- --config tests/mourad/helpers/vite.capture.config.ts
```

Vérification rapide :

```powershell
Invoke-RestMethod http://127.0.0.1:5000/api/health
Invoke-RestMethod http://127.0.0.1:5000/api/database/status
```

## 4. Exécution des tests

### 4.1 Charge progressive K6

```bash
k6 run --summary-export tests/mourad/results/k6-summary.json tests/mourad/k6-progressive-load.js
```

Stages : 10 VUs (10 s) → 50 VUs (20 s) → 100 VUs (20 s) → 0 (10 s), soit 60 s.  
Endpoints : `/api/health`, `/api/database/status`, `/api/incidents`.  
Seuils configurés : `p(95) < 500 ms`, `http_req_failed < 1 %`, `requests_success > 99 %`.

### 4.2 Résilience / Chaos (isolé local)

```bash
node tests/mourad/resilience-test.js
```

Injecte 3 pannes **synthétiques** via `/api/qa/chaos-inject` (`memory_leak`, `network_latency`, `redis_packet_loss`), vérifie la création et la visibilité des incidents P1 dans la War Room (`/api/incidents`, `/api/incidents/:id/messages`, `/api/audit-logs`), puis résout chaque incident (`PATCH /api/incidents/:id`) et vérifie le retour à la normale de `/api/health`.

### 4.3 PostgreSQL et mode fallback

```bash
node tests/mourad/postgres-check.js
```

Vérifie la connexion TCP/PG (port 5432), la version, les 9 tables `sentinel_*`, le JSON de persistance local et l'état du mode hybride via `/api/database/status`.

### 4.4 Build et infrastructure

```bash
# Sur un poste à mémoire limitée (8 Go), limiter le tas V8 :
$env:NODE_OPTIONS='--max-old-space-size=2048'   # PowerShell (Linux : export NODE_OPTIONS=...)
npm run build
Get-ChildItem dist -Recurse -File
docker ps --filter name=sentinel-mourad-pg
```

Résultat observé sur le poste de test (dernière exécution) : `EXIT=0`, `✓ built in 36.76s`, 5 268 modules transformés, `index.html` + `assets/` dans `dist/` (avertissement Vite : un chunk > 500 Ko). Une exécution antérieure sur poste moins chargé avait donné `26.13s`.

## 5. Résultats enregistrés

Tous les résultats réels sont écrits dans `tests/mourad/results/` :

| Fichier | Contenu |
|---|---|
| `k6-summary.json` / `k6-output.txt` | Dernière exécution K6 (PostgreSQL connecté) |
| `k6-summary-run1-fallback.json` / `k6-output-run1.txt` | Exécution K6 initiale (avant correction `PGHOST`, fallback JSON) |
| `resilience-results.json` | Détail des 3 scénarios Chaos et de la récupération |
| `postgres-results.json` | Connexion, tables, mode hybride |
| `db-init-output.txt`, `build-output.txt` | Journaux bruts `npm run db:init` et `npm run build` |

## 6. Captures d'écran réelles

`helpers/capture_terminal.py` lance une console PowerShell visible, exécute un script de `helpers/captures/`, puis prend une capture d'écran réelle avec `PIL.ImageGrab` :

```bash
python tests/mourad/helpers/capture_terminal.py \
  --script tests/mourad/helpers/captures/04_k6_load.ps1 \
  --out screenshots/mourad/04_execution_k6.png --wait 28
```

Les captures numérotées 01 à 09 sont disponibles dans `screenshots/mourad/` et intégrées au rapport `rapport_Mourad_Sentinel_DevOps.pdf`.

## 7. Suite complète « Rapport de tests SRE – Performance, Chaos et Base de données »

Script supplémentaires couvrant explicitement les 4 endpoints demandés (`/api/health`, `/api/database/status`, `/api/qa/stats`, `/api/incidents`) :

```powershell
# Santé des 4 endpoints
node tests/mourad/api-smoke.js

# Charge K6 prudente (5 → 20 → 40 VUs sur 50 s)
& "C:\Users\DELL\AppData\Local\Temp\opencode\k6\k6-v2.4.0-windows-amd64\k6.exe" run --summary-export tests/mourad/results/load-test-summary.json tests/mourad/load-test.js

# Chaos synthétique + remontée War Room + récupération
node tests/mourad/chaos-db.test.js

# Régénération du rapport PDF (17 pages, 10 captures intégrées)
python tests/mourad/helpers/generate_sre_report_pdf.py
```

Résultats réels de cette suite (fichiers `tests/mourad/results/` : `api-smoke-results.json`, `load-test-summary.json`, `load-test-output.txt`, `chaos-db-results.json`, `chaos-db-output.txt`) :
- **Santé API** : `PASS` (4 endpoints HTTP 200).
- **K6** : p95 **384,13 ms**, 5 352 req, 106,27 req/s, **0,00 %** erreurs HTTP, 100 % checks ; 3 seuils **PASS**.
- **Chaos** : `PASS` (`#872`, `#167`, `#530` P1 visibles War Room, tous `resolved`, health `ok`, 11 logs d'audit).
- **PostgreSQL 16.16** : 9/9 tables, fallback actif ; `db:init` seed en échec (`title` NULL).

Les **10 captures réelles** de cette suite se trouvent dans `tests/mourad/screenshots/` et sont intégrées avec légende et explication dans `Rapport_tests_SRE_Mourad.md` / `Rapport_tests_SRE_Mourad.pdf`. Les captures console sont générées par les scripts `helpers/captures/sre_*.ps1` et la capture War Room est obtenue via le navigateur intégré sur `http://localhost:5173/#incidents` (rôle Mourad ADMIN, incident `#518` créé pendant les tests).

Commandes Git prêtes à copier : `tests/mourad/git_commands.md` ; description de PR : `tests/mourad/PR_DESCRIPTION.md`.
