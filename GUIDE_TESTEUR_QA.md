# 🛡️ GUIDE DU RESPONSABLE QA & TESTS - SENTINEL DEVOPS

Ce document contient l'intégralité des instructions, commandes Git, outils et exemples de code pour permettre au **Responsable Tests & QA** de récupérer le projet depuis GitHub, de le lancer, d'exécuter et d'écrire des tests, et de soumettre ses contributions sans toucher à la branche principale (`main`).

---

## 📋 SOMMAIRE
1. [Workflow Git : Récupérer le projet sans impacter la branche originale](#1-workflow-git)
2. [Installation & Lancement de l'environnement](#2-installation--lancement)
3. [Rôle QA dans Sentinel : Comment utiliser la plateforme](#3-rôle-qa-dans-sentinel)
4. [Outils & Frameworks de Test supportés](#4-outils--frameworks-de-test)
5. [Exemples de Code de Test (Jest, Playwright, API)](#5-exemples-de-code-de-test)
6. [Comment ajouter et soumettre ses remarques et tests](#6-comment-soumettre-ses-contributions)

---

## 1. WORKFLOW GIT : RÉCUPÉRER LE PROJET SANS IMPACTER LA BRANCHE ORIGINALE

Pour préserver le code source original et respecter les bonnes pratiques DevSecOps, **tu ne dois jamais pousser directement sur `main`**. Tu vas travailler sur une branche isolée et ouvrir une *Pull Request* (PR).

### Étape 1 : Cloner le dépôt GitHub
Ouvre un terminal (PowerShell ou Bash) et exécute :
```bash
git clone https://github.com/mohammedsai3/sentinel-devops.git
cd sentinel-devops
```

### Étape 2 : Créer ta branche de test dédiée
Crée et bascule sur une nouvelle branche avec un nom explicite :
```bash
git checkout -b qa/validation-tests-cockpit
```

### Étape 3 : Vérifier que tu es bien sur ta branche
```bash
git status
# Tu dois voir : "On branch qa/validation-tests-cockpit"
```

---

## 2. INSTALLATION & LANCEMENT

### Prérequis
- **Node.js** (v18 ou supérieur) : Vérifier avec `node -v`
- **npm** : Vérifier avec `npm -v`

### Étape 1 : Installer les dépendances
```bash
npm install
```

### Étape 2 : Configurer l'environnement local
Copie le modèle d'environnement `.env.example` vers `.env` :
```bash
# Sur Windows PowerShell :
Copy-Item .env.example .env

# Sur Linux / macOS / Git Bash :
cp .env.example .env
```

Ouvre le fichier `.env` et ajoute ta clé API Groq (gratuite sur [console.groq.com](https://console.groq.com)) :
```env
GROQ_API_KEY=gsk_votre_cle_groq_ici
VITE_GROQ_API_KEY=gsk_votre_cle_groq_ici
PORT=5000
```

### Étape 3 : Démarrer l'application

Il faut ouvrir **deux terminaux** :

**Terminal 1 : Serveur Backend API & Persistance**
```bash
node server/index.js
```
*Le serveur démarre sur `http://localhost:5000` (Healthcheck : `http://localhost:5000/api/health`)*

**Terminal 2 : Frontend Vite / React**
```bash
npm run dev
```
*L'application web est accessible sur `http://localhost:5173`*

---

## 3. RÔLE QA DANS SENTINEL : COMMENT UTILISER LA PLATEFORME

Dans l'interface web (`http://localhost:5173`) :

1. **Changer de Rôle** : Dans le menu supérieur droit, sélectionne le profil **Aymane (Lead QA)** ou bascule via l'onglet **Cockpit QA**.
2. **Tester le Projet Importé** :
   - Clique sur **"Exécuter la Suite Complète (Playwright / Jest)"**.
   - Le moteur backend analyse les fichiers réels du projet actif (ex: `AbsenceManagementCore`) et lance une batterie dynamique de tests de contrats d'interface, gestion de concurrence et validations API.
   - Les résultats s'affichent avec la durée d'exécution (en millisecondes), les assertions validées et les détails techniques.
3. **Afficher la Console & Logs Terminal** :
   - Clique sur **"Afficher Logs Terminal"** pour inspecter les traces brutes d'exécution.
4. **Chaos Engineering & Résilience** :
   - Dans la section *Chaos Engineering*, clique sur **"Injecter panne"** (ex: Latence réseau, Saturation CPU ou Memory leak).
   - Cela crée instantanément un **vrai ticket d'incident SRE dans la War Room** avec diagnostic IA Groq automatique.
5. **Exports des Rapports** :
   - Va dans l'onglet **Rapports Comex** et clique sur **Génération PDF** pour télécharger un rapport exécutif officiel sans aucune popup bloquante.

---

## 4. OUTILS & FRAMEWORKS DE TEST

En tant que QA, voici les outils et langages que tu peux utiliser et intégrer :

| Outil | Type de Test | Langage / Format | Objectif |
| :--- | :--- | :--- | :--- |
| **Jest / Vitest** | Tests Unitaires & Intégration | JavaScript / TypeScript | Tester les fonctions, calculs de dates d'absence, services backend. |
| **Playwright** | Tests End-to-End (E2E) | TypeScript / JS | Simuler la navigation utilisateur réelle, clics, formulaires, screenshots. |
| **K6** | Tests de Charge & Performance | JavaScript | Valider la tenue en charge sous 10 000 requêtes/seconde. |
| **Chaos Mesh** | Tests de Résilience | YAML / API | Simuler la perte de pods, latence réseau Redis ou pannes BDD. |
| **cURL / Supertest** | Tests d'API REST | HTTP / Bash / JS | Valider les codes HTTP (200, 400, 401, 500) et schémas JSON. |

---

## 5. EXEMPLES DE CODE DE TEST

### Exemple 1 : Test d'API REST avec Jest & Supertest (`tests/api.test.js`)
```javascript
const BASE_URL = 'http://localhost:5000';

describe('Suite QA - Validation des Endpoints Sentinel', () => {
  // Test 1 : Healthcheck
  test('GET /api/health doit retourner 200 OK avec le statut de la base', async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    const data = await res.json();
    
    expect(res.status).toBe(200);
    expect(data.status).toBe('ok');
    expect(data.databaseStats).toBeDefined();
  });

  // Test 2 : Exécution dynamique des tests QA
  test('POST /api/qa/run-project-tests doit analyser les fichiers réels', async () => {
    const res = await fetch(`${BASE_URL}/api/qa/run-project-tests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectName: 'AbsenceManagementCore',
        suiteName: 'Jest Unit Verification',
        files: [
          { name: 'AbsenceService.ts', path: 'src/services/AbsenceService.ts' }
        ]
      })
    });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(Array.isArray(data.testCases)).toBe(true);
    expect(data.passedCount).toBeGreaterThan(0);
  });
});
```

### Exemple 2 : Test E2E avec Playwright (`tests/e2e.spec.ts`)
```typescript
import { test, expect } from '@playwright/test';

test.describe('Validation Parcours Utilisateur Sentinel', () => {
  test('Connexion et bascule vers le Cockpit QA', async ({ page }) => {
    // 1. Accéder à l'application
    await page.goto('http://localhost:5173');

    // 2. Vérifier le titre de l'application
    await expect(page).toHaveTitle(/Sentinel/);

    // 3. Basculer sur le rôle QA
    const qaRoleButton = page.locator('text=Aymane (QA)');
    if (await qaRoleButton.isVisible()) {
      await qaRoleButton.click();
    }

    // 4. Lancer la suite de tests
    const runBtn = page.locator('button:has-text("Exécuter la Suite Complète")');
    await runBtn.click();

    // 5. Vérifier que les résultats s'affichent
    await expect(page.locator('text=Taux de Réussite')).toBeVisible({ timeout: 10000 });
  });
});
```

### Exemple 3 : Tester les Endpoints en ligne de commande (cURL / PowerShell)
```powershell
# Tester la santé de l'API
curl http://localhost:5000/api/health

# Tester l'état de la base de données (PostgreSQL / Hybride)
curl http://localhost:5000/api/database/status

# Exécuter les 14 tests d'intégration intégrés au backend
node server/test-all.js
```

---

## 6. COMMENT SOUMETTRE SES CONTRIBUTIONS

Une fois tes tests écrits, tes correctifs ajoutés ou tes fichiers de test créés :

### Étape 1 : Vérifier le statut de tes modifications
```bash
git status
```

### Étape 2 : Ajouter tes fichiers modifiés
```bash
git add tests/
git add .
```

### Étape 3 : Enregistrer un commit avec un message clair
```bash
git commit -m "qa: ajout de la suite de tests Playwright E2E et validation contrats API"
```

### Étape 4 : Pousser ta branche vers GitHub
```bash
git push -u origin qa/validation-tests-cockpit
```

### Étape 5 : Ouvrir la Pull Request sur GitHub
1. Va sur le dépôt GitHub : `https://github.com/mohammedsai3/sentinel-devops`
2. Un bandeau jaune s'affiche : **"qa/validation-tests-cockpit had recent pushes"** -> Clique sur **Compare & pull request**.
3. Renseigne la description :
   - Ce qui a été testé.
   - Les éventuelles anomalies (bugs) constatées.
   - Les résultats d'exécution.
4. Clique sur **Create pull request**.

Mohammed (l'auteur du backend) pourra ainsi relire tes ajouts, tester tes scripts, et fusionner ta branche dans `main` en toute sécurité !
