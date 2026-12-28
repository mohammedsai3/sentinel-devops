# Commandes PowerShell – Mourad (`qa/mourad-tests-perf-chaos`)

> **À exécuter uniquement avec ton accord.** Aucun commit, push ni Pull Request n'a été réalisé automatiquement.  
> Ne jamais pousser directement sur `main`, ne jamais commiter `.env` ni aucune clé API / mot de passe.

## 1. Vérifier la branche et les modifications

```powershell
cd "C:\Users\DELL\.gemini\antigravity\brain\a30ad6e6-22a0-4088-a552-c9121df22e17\sentinel-devops"
git branch --show-current
git status --short --branch
git diff --stat
```

Résultat attendu : `qa/mourad-tests-perf-chaos`, avec uniquement les fichiers de la partie Mourad en non suivi.

## 2. Contrôle de sécurité avant ajout (aucun secret)

```powershell
git check-ignore -v .env
git status --short | Select-String -Pattern '\.env|GROQ|secret|key'
```

La première commande doit confirmer que `.env` est ignoré ; la seconde ne doit rien retourner.

## 3. Ajouter uniquement les fichiers de ma partie

```powershell
git add tests/mourad/
git add tests/mourad/screenshots/
git add screenshots/mourad/
git add Rapport_tests_SRE_Mourad.md Rapport_tests_SRE_Mourad.pdf
git add README_MOURAD_TESTS.md rapport_Mourad_Sentinel_DevOps.md rapport_Mourad_Sentinel_DevOps.pdf
git status --short
```

## 4. Créer le commit (message imposé)

```powershell
git commit -m "test(mourad): add performance resilience tests and SRE report"
git log --oneline -3
```

## 5. Pousser la branche sur GitHub (après validation)

```powershell
git push -u origin qa/mourad-tests-perf-chaos
```

## 6. Ouvrir une Pull Request

Via le navigateur : <https://github.com/mohammedsai3/sentinel-devops/pulls> → **Compare & pull request**  
Base : `main` ← Compare : `qa/mourad-tests-perf-chaos`.

Ou en ligne de commande (GitHub CLI, si installé) :

```powershell
gh pr create --base main --head qa/mourad-tests-perf-chaos --title "test(mourad): performance, chaos et BDD - Rapport SRE complet" --body-file tests/mourad/PR_DESCRIPTION.md
```

## 7. Mettre à jour la branche avec `main` si nécessaire (avant commit)

```powershell
git fetch origin
git checkout main
git pull origin main
git checkout qa/mourad-tests-perf-chaos
git merge main
```
