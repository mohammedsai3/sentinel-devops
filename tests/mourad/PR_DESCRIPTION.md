## Titre de la Pull Request

`test(mourad): performance, chaos et BDD – Rapport SRE complet`

## Description

Branche : `qa/mourad-tests-perf-chaos` → `main`  
Responsable : Mourad (SRE / Testing Performance, Chaos & BDD)  
Environnement : clonel local isolé (`127.0.0.1:5000`, `localhost:5173`, PostgreSQL **16.16** en conteneur Docker local, fallback JSON actif). Aucune simulation destructive sur un environnement partagé.

### Contenu ajouté
- Scripts K6, Chaos/résilience, BDD et contrôle de santé : `tests/mourad/`
  - `load-test.js` : montée progressive prudente (5 → 20 → 40 VUs) sur `/api/health`, `/api/database/status`, `/api/qa/stats`, `/api/incidents` ; mesure p95 et taux d'erreur.
  - `chaos-db.test.js` : 3 injections synthétiques (`memory_leak`, `network_latency`, `redis_packet_loss`), remontée War Room, résolution et retour à `ok`.
  - `api-smoke.js`, `postgres-check.js`, `resilience-test.js`, `k6-progressive-load.js`, `helpers/`.
- Résultats réels JSON et journaux : `tests/mourad/results/`
- Captures d'écran réelles prises pendant les tests : **10 captures** dans `tests/mourad/screenshots/` (et 9 dans `screenshots/mourad/`)
- Rapports : `Rapport_tests_SRE_Mourad.md` / `Rapport_tests_SRE_Mourad.pdf` (**Rapport de tests SRE – Performance, Chaos et Base de données**, 17 pages, 13 sections, 10 captures intégrées) ; version précédente conservée `rapport_Mourad_Sentinel_DevOps.*`
- Procédures : `tests/mourad/README.md`, `tests/mourad/git_commands.md`, `README_MOURAD_TESTS.md`

### Résultats réels (voir rapport pour le détail)
- Santé API : **PASS** sur les 4 endpoints `/api/health`, `/api/database/status`, `/api/qa/stats`, `/api/incidents` (HTTP 200).
- Charge K6 prudente (5 → 20 → 40 VUs) : **PASS** — p95 **384,13 ms** (< 500 ms), **5 352** requêtes, **106,27 req/s**, **0,00 %** d'erreurs HTTP, **100 %** de checks ; pics transitoires sur `/api/health` (p95 569,92 ms, médiane 7,52 ms) à surveiller sur environnement dédié.
- Résilience : 3 scénarios Chaos **PASS** (`#872`, `#167`, `#530` P1 visibles War Room, tous `resolved`, `/api/health = ok`, 11 logs d'audit) ; incident `#518` `[Chaos Engineering]` créé pendant les tests et visible dans la War Room.
- PostgreSQL **16.16** : 9/9 tables `sentinel_*`, fallback `localJson.active = true` ; réserve réelle sur le seed `npm run db:init` (`title` NULL) et pool `pg` non fermé (**FAIL seed**, conservé).
- Build TypeScript/Vite : `npm run build` réussi (`EXIT=0`, `✓ built in 36.76s`, 5 268 modules, `NODE_OPTIONS=--max-old-space-size=2048`) ; avertissement Vite chunk > 500 Ko conservé.

### Points d'attention / hors périmètre
- Kubernetes / Chaos Mesh : **NON EXÉCUTÉ** (absents de l'environnement local isolé), à valider sur un cluster dédié.
- Aucune modification fonctionnelle des coéquipiers, aucun push direct sur `main`, aucun secret ni `.env` commité.
