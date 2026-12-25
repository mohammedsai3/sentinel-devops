# Guide Git & collaboration — à faire par l'équipe

> Ce guide répond à la demande du professeur : montrer **Git**, **la collaboration**,
> **les problèmes et leurs résolutions**, **le travail en équipe**, comme un vrai projet.

---

## A. Les 4 règles de l'équipe (à afficher sur une diapositive)

1. **Aucun push direct sur `main`.** Tout passe par une Pull Request (PR).
2. **1 tâche = 1 branche = 1 PR.** Nom de branche : `type/sujet` (ex. `qa/aymen-tests-e2e-api`).
3. **Message de commit clair.** Format : `type(portée): ce que ça fait`
   (ex. `sec(tasnim): validation des adresses IP du WAF`).
4. **1 PR = 1 relecture.** Mohammed relit, commente, puis fusionne. La branche est supprimée après fusion.

---

## B. Ce que chaque membre doit faire maintenant

### 1. Aymene — pousser son travail (priorité absolue)
Sa branche n'existe pas sur GitHub. Sans elle, le prof ne voit ni ses 92 tests,
ni `BUGS.md`, ni `RAPPORT.md`.

```bash
git checkout main
git pull origin main
git checkout -b qa/aymen-tests-e2e-api
# placer les fichiers dans tests/aymen/ (BUGS.md, RAPPORT.md, tests Vitest, tests Playwright)
git add tests/aymen package.json GUIDE_TESTEUR_QA.md
git commit -m "test(aymen): suites Vitest et Playwright, BUGS.md et RAPPORT.md"
git push -u origin qa/aymen-tests-e2e-api
```
Puis sur GitHub : **Compare & pull request** vers `main`. Dans la description, écrire :
- ce qui a été testé ;
- le résultat (x pass / y fail) ;
- le lien avec `BUGS.md` (B-1 à B-16).

Si Aymene a perdu ses fichiers : il doit reconstruire au minimum `BUGS.md` et un petit
test qui échoue volontairement sur un bug réel (ex. B-4 : 404 en HTML). Un vrai test
vaut mieux qu'un fichier vide.

### 2. Tasnim — sa PR #3 est déjà prête
Rien à pousser. Son travail est sur `sec/tasnim-devsecops-features` (commits `c6e7f5b`, `29fd36c`).
Elle doit juste :
- répondre au commentaire de revue de Mohammed si besoin ;
- supprimer sa branche après la fusion.

### 3. Mourad — déjà fusionné (PR #2)
Rien à faire côté Git. Il peut montrer :
```bash
git show --stat 167892c                 # ses fichiers de test
git log --oneline -- tests/mourad/      # son historique
```
Et préparer ses résultats K6 / chaos pour l'oral.

### 4. Mohammed (toi) — chef de projet Git
**a) Fusionner la PR #3 (Tasnim) :**
1. GitHub → onglet **Pull requests** → ouvrir la PR #3.
2. Onglet **Files changed** : lire les 4 fichiers.
3. Laisser un commentaire de revue, même court : « Revue OK : validation IP via `net.isIP()`,
   test WAF présent. Fusion autorisée. »
4. Cliquer **Merge pull request** → **Confirm merge** → **Delete branch**.

**b) Faire la même chose pour la PR d'Aymene** dès qu'elle est ouverte.

**c) Mettre à jour ton dépôt local :**
```bash
git checkout main
git pull origin main
```

**d) Ouvrir 2 PR de ton côté (pour rester dans les règles) :**

Branche 1 — retirer les secrets du dépôt :
```bash
git checkout -b chore/securite-db-json
git rm --cached server/data/db.json
printf "server/data/db.json\n" >> .gitignore
git add .gitignore
git commit -m "chore: retirer db.json du suivi Git (mots de passe en clair)"
git push -u origin chore/securite-db-json
```
→ PR → demander la revue à Tasnim (elle a trouvé le problème) → fusionner.

Branche 2 — ajouter la CI GitHub Actions :
```bash
git checkout main && git pull origin main
git checkout -b ci/github-actions
mkdir -p .github/workflows
# créer .github/workflows/ci.yml (voir PLAN_SOUTENANCE_SENTINEL.md section 2)
git add .github/workflows/ci.yml
git commit -m "ci: ajouter le workflow GitHub Actions (build + audit)"
git push -u origin ci/github-actions
```
→ PR → demander la revue à Aymene → fusionner. La CI tourne alors sur chaque PR.

---

## C. Règle de collaboration : gérer un conflit (à savoir expliquer)

Si `main` a avancé pendant qu'un membre travaille sur sa branche, il met sa branche à jour :
```bash
git checkout qa/aymen-tests-e2e-api
git pull origin main          # merge main dans la branche
# si conflit : ouvrir le fichier, garder la bonne version, puis :
git add <fichier>
git commit -m "merge: résoudre le conflit avec main"
git push origin qa/aymen-tests-e2e-api
```
La PR se met à jour automatiquement. C'est une vraie résolution de conflit à montrer.

**Ordre recommandé pour créer un vrai cas :** fusionner la PR #3 (Tasnim) d'abord, puis
demander à Aymene de faire `git pull origin main` dans sa branche avant de pousser.

---

## D. Preuves à montrer au professeur

| Preuve | Où la trouver | Ce que ça montre |
|---|---|---|
| Liste des PR | GitHub → Pull requests | 1 PR par membre, relue et fusionnée |
| Graphique des branches | GitHub → Insights → Network | Travail en parallèle, puis fusion |
| Diff d'une PR | PR → Files changed | Relecture du code |
| Commentaires de revue | PR → Conversation | Collaboration réelle |
| Auteurs des commits | `git log --format='%h %an %s'` | Chaque membre a son historique |
| Tests dans le dépôt | GitHub → `tests/` | Travail vérifiable |
| CI verte | GitHub → Actions | Automatisation |

Vérification des auteurs (déjà bons pour Tasnim et Mourad ; à refaire après le push d'Aymene) :
```bash
git log --all --format='%h | %an | %s' -20
```

---

## E. Script de démo Git (5 minutes, à répéter)

```bash
git branch -a                                  # branches locales et distantes
git log --oneline --graph --all                # historique et fusions
git show --stat 29fd36c                        # commit de Tasnim
git show --stat 167892c                        # commit de Mourad
git log --oneline -- tests/                    # qui a travaillé sur les tests
git diff main origin/sec/tasnim-devsecops-features   # apport de la PR #3
```
Sur GitHub :
1. **Pull requests** → montrer #2 (Mourad, fusionnée), #3 (Tasnim), #4 (Aymene).
2. **Insights → Network** → montrer les branches parallèles.
3. Une PR → **Files changed** → montrer commentaire de revue.

Phrase à dire : « Personne n'écrit sur `main`. Chaque membre crée sa branche, commite avec
un message clair, ouvre une PR. Un autre membre relit, puis on fusionne. »

---

## F. À ne jamais commiter

- `.env` (déjà ignoré) et toute clé `gsk_`
- `server/data/db.json` (après le retrait)
- les dossiers PDF / dossiers de soutenance personnels
- `node_modules/`, `dist/`, `server/pgdata/` (déjà ignorés)
