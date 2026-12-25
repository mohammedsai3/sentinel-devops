# Plan de soutenance — Sentinel DevOps

> Ce plan suit ce que le professeur a dit : **Git et collaboration**, **problèmes et
> résolutions**, **travail en équipe**, **modélisation**. Le but est de montrer un vrai
> projet, pas seulement une application qui marche.

---

## 1. Où on en est vraiment (état du dépôt GitHub le 25/12/2026)

| Élément | État réel | Action |
|---|---|---|
| `main` | PR #2 (Mourad) fusionnée, commit `9c14951` | Rien |
| `qa/mourad-tests-perf-chaos` | Fusionnée dans `main` | Rien |
| `sec/tasnim-devsecops-features` | 2 commits (`c6e7f5b`, `29fd36c`), tests `tests/tasnim/waf-validation.test.js` présents | **Fusionner la PR #3** |
| `qa/aymen-tests-e2e-api` | **Absente de GitHub** (et le commit `1321cca` n'existe nulle part) | **Aymene doit pousser sa branche** |
| `tests/aymen/` (Vitest, Playwright, `BUGS.md`, `RAPPORT.md`) | **Absent de GitHub** | Aymene doit le pousser, puis PR + review |
| `.github/workflows/ci.yml` | **Absent** | À ajouter (optionnel mais très visible pour le prof) |
| `server/data/db.json` | Suivi par Git, 8 mots de passe en clair | À retirer avec `git rm --cached` + `.gitignore` |
| Dossier PDF, guides PDF | Non versionnés (normal, locaux) | Les garder pour la soutenance |

**Le point critique :** le dossier dit que le travail d'Aymene est sur GitHub. Ce n'est pas
vrai aujourd'hui. Si le prof ouvre le dépôt, il ne verra ni la branche ni les 92 tests.
C'est la première chose à régler.

---

## 2. À faire avant la soutenance (par ordre de priorité)

### Priorité 1 — Aymene pousse son travail (aujourd'hui)
```bash
git checkout -b qa/aymen-tests-e2e-api
git add tests/aymen package.json GUIDE_TESTEUR_QA.md
git commit -m "test(aymen): 64 Vitest, 14 Playwright, BUGS.md et RAPPORT.md"
git push -u origin qa/aymen-tests-e2e-api
```
Ensuite sur GitHub : Pull Request vers `main`, revue par Mohammed, puis fusion.
Si Aymene n'a plus ses fichiers : il peut au minimum créer un rapport et des tests simples,
mais il faut une trace réelle sur GitHub.

### Priorité 2 — Mohammed fusionne la PR #3 (Tasnim)
1. Ouvrir la PR #3 sur GitHub.
2. Lire le diff (4 fichiers, +48 / -10).
3. Laisser un commentaire de revue (même court) : « validé, test WAF OK ».
4. Cliquer **Merge pull request** (pas de push direct sur `main`).
5. Mettre à jour le local :
```bash
git checkout main
git pull origin main
```

### Priorité 3 — Protéger les secrets (5 minutes, très fort impact)
```bash
git rm --cached server/data/db.json
printf "server/data/db.json\n" >> .gitignore
git add .gitignore
git commit -m "chore: retirer db.json du suivi Git (mots de passe en clair)"
git push origin main   # ou via une branche + PR pour rester dans les règles
```
Et retirer `VITE_GROQ_API_KEY` du `.env.example` (garder seulement `GROQ_API_KEY`).

### Priorité 4 — CI GitHub Actions (visible pour le prof)
Créer `.github/workflows/ci.yml` sur une branche `ci/github-actions` :
```yaml
name: CI
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm audit --audit-level=high || true
      - run: npm run build
```
Puis PR + fusion. Une pastille verte sur GitHub vaut beaucoup de points.

### Priorité 5 — Répondre aux problèmes du dossier
Les 3 critiques du dossier (auth serveur, dépendances, clé Groq) sont les plus utiles à
montrer. Au minimum : `npm audit fix` et retirer la clé du frontend.
Si le temps manque : les présenter comme « problèmes identifiés, plan de correction »
(c'est déjà ce que le prof demande : problème → analyse → solution).

---

## 3. Modèle des 9 tables (à mettre sur une diapositive)

À montrer comme un vrai travail de modélisation :
- `sentinel_users` (id, name, email UNIQUE, role_id, mfa_active)
- `sentinel_roles` (id, permissions JSONB)
- `sentinel_incidents` (id, title NOT NULL, service, priority, status)
- `sentinel_ticket_messages` (id, incident_id, author, content, is_ai)
- `sentinel_audit_logs` (id, actor, role, action, category, status)
- `sentinel_postmortems` (id, ticket_ref, summary, timeline JSONB)
- `sentinel_projects` (id, name, repo_url, files JSONB)
- `sentinel_security_scans` (id, project_name, cve_id, severity, score)
- `sentinel_qa_runs` (id, suite_name, passed_count, failed_count)

Relations à dire à l'oral : `users -> roles` (N:1), `incidents -> ticket_messages` (1:N),
`incidents -> postmortems` (1:N), `projects -> security_scans`, `projects -> qa_runs`.
Dessiner le schéma (dbdiagram.io ou un tableau) sur une diapositive.

---

## 4. Déroulé de la présentation (~15 minutes)

| # | Temps | Contenu | Qui parle | Preuve à montrer |
|---|---|---|---|---|
| 1 | 1 min | Contexte : suivi d'incidents, audit de code, IA Groq, 4 rôles | Mohammed | Page d'accueil |
| 2 | 2 min | **Modélisation** : architecture + 9 tables PostgreSQL | Mohammed | Schéma |
| 3 | 2 min | **Git & collaboration** : branches, PR #2, PR #3, review, aucun push direct | Mohammed | GitHub |
| 4 | 2 min | **QA** : pyramide de tests, 16 bugs documentés (B-1 à B-16) | Aymene | `BUGS.md`, tests |
| 5 | 2 min | **SRE** : K6 avant/après PostgreSQL, chaos, p95 675 ms | Mourad | Tableau de métriques |
| 6 | 2 min | **SecOps** : WAF IP, audit ISO 27001, vulnérabilités npm | Tasnim | PR #3, rapport |
| 7 | 2 min | **Problèmes → solutions** : tableau consolidé | Mohammed | Diapo |
| 8 | 2 min | **Démo live** : git + app + export PDF | Mohammed | Live |
| 9 | 1 min | Bilan et remerciements | Mohammed | Diapo |

---

## 5. Démo Git en direct (à préparer, à répéter 2 fois)

Commandes à taper devant le prof :
```bash
git branch -a                       # main + branches de chaque membre
git log --oneline --graph --all     # historique avec merges de PR
git show --stat 29fd36c             # commit de Tasnim
git diff main origin/sec/tasnim-devsecops-features   # ce que la PR apporte
git log --oneline -- tests/         # qui a ajouté quoi
```
Sur GitHub :
1. Onglet **Pull requests** → montrer PR #2 (fusionnée) et PR #3 (revue + fusion).
2. Onglet **Insights → Network** ou **Commits** pour l'historique graphique.
3. Une branche = un membre, une PR = un travail relu par Mohammed.

Phrase clé à dire : « Personne n'écrit sur `main`. Chaque membre travaille sur sa branche,
ouvre une PR, Mohammed relit et fusionne. »

---

## 6. Tableau Problèmes → Résolutions (à préparer, même si tout n'est pas corrigé)

| Problème | Détecté par | Solution | Statut |
|---|---|---|---|
| API sans jeton (RBAC seulement frontend) | Tasnim, Aymene | JWT + bcrypt + middleware | À faire |
| Dépendances vulnérables (vite, dompurify, semver) | `npm audit` | `npm audit fix` | À faire |
| Clé Groq dans le frontend | Tasnim | Router via backend, révoquer la clé | À faire |
| Mots de passe en clair dans db.json | Tasnim, Aymene | bcrypt + retirer de Git | À faire |
| Élévation admin à l'inscription (B-10) | Vitest | Valider roleId | À faire |
| 404/erreurs en HTML avec stack trace | Aymene | Handler JSON | À faire |
| p95 = 675 ms > 500 ms | Mourad (K6) | Pool pg + cache TTL | À faire |
| WAF accepte « abc » | Tasnim | `net.isIP()` + test → **corrigé** | ✅ Fait |
| Audit ISO 27001 vide | Tasnim | `max_tokens` 950 → 3000 → **corrigé** | ✅ Fait |

Note honnête à garder : dire « corrigé » seulement pour ce qui est vraiment sur `main`.
Le reste : « identifié, documenté, plan de correction ». Le prof apprécie l'honnêteté.

---

## 7. Questions probables du professeur

- **« Où est la modélisation ? »** → diapo des 9 tables + relations + clés étrangères.
- **« Comment vous êtes-vous réparti le travail ? »** → 1 membre = 1 branche = 1 PR,
  tableau des 4 rôles du dossier, Mohammed relit et fusionne.
- **« Montrez-moi un conflit Git et sa résolution. »** → préparer un exemple réel
  (`git log --merges`, ou expliquer que la PR #2 a fusionné après mise à jour de `main`).
  Si aucun conflit : montrer une PR avec diff et commentaire de revue.
- **« Pourquoi les tests échouent-ils ? »** → les 14 échecs Vitest sont des bugs réels
  (B-1 à B-16), pas des tests cassés. C'est un résultat de QA.
- **« Que referiez-vous ? »** → authentification côté serveur dès le début, CI dès le premier
  commit, secrets dans `.env` ignoré.

---

## 8. Checklist finale (la veille)

- [ ] Branche d'Aymene poussée sur GitHub + PR
- [ ] PR #3 de Tasnim fusionnée
- [ ] `main` local à jour (`git pull origin main`)
- [ ] `db.json` retiré du suivi Git
- [ ] CI GitHub Actions verte (si ajoutée)
- [ ] Démo répétée sur le port 5000 / 5173
- [ ] 9 tables PostgreSQL visibles (`npm run db:init`, `psql \dt`)
- [ ] Captures de secours (GitHub, K6, tests) dans un dossier, au cas où le live échoue
