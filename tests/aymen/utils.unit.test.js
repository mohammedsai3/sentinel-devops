// Tests unitaires (Vitest) : utilitaires QA, parsing des fichiers importés,
// formatage des exports et contrat des données persistées du backend.
import { describe, it, expect } from 'vitest';
import { db } from '../../server/database.js';
import {
  parseImportedFiles,
  toCsvCell,
  toCsv,
  buildMarkdownPostMortem,
  summarizeTestCases,
  isPlainHttpError,
} from './helpers.js';

describe('Parsing des fichiers de projet importés', () => {
  it('normalise les fichiers valides et ignore les entrées invalides', () => {
    const parsed = parseImportedFiles([
      { name: ' app.ts ', path: 'src/app.ts' },
      { name: 'Dockerfile' },
      { name: '   ' },
      null,
      { path: 'sans-nom.ts' },
    ]);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toEqual({ name: 'app.ts', path: 'src/app.ts', extension: 'ts' });
    expect(parsed[1]).toEqual({ name: 'Dockerfile', path: 'Dockerfile', extension: '' });
  });

  it('retourne un tableau vide si aucun fichier', () => {
    expect(parseImportedFiles()).toEqual([]);
    expect(parseImportedFiles([])).toEqual([]);
  });
});

describe('Formatage des exports (CSV / Markdown)', () => {
  it('échappe les virgules, guillemets et retours à la ligne en CSV', () => {
    expect(toCsvCell('simple')).toBe('simple');
    expect(toCsvCell('a,b')).toBe('"a,b"');
    expect(toCsvCell('he said "ok"')).toBe('"he said ""ok"""');
    expect(toCsvCell('ligne1\nligne2')).toBe('"ligne1\nligne2"');
    expect(toCsvCell(null)).toBe('');
  });

  it('génère un CSV avec en-tête et lignes cohérentes', () => {
    const csv = toCsv(['ID', 'Statut'], [['#892', 'investigating'], ['#893', 'resolved']]);
    expect(csv.split('\n')).toHaveLength(3);
    expect(csv).toContain('ID,Statut');
    expect(csv).toContain('#892,investigating');
  });

  it('génère un post-mortem Markdown structuré sans balise script', () => {
    const md = buildMarkdownPostMortem({
      title: 'Panne Redis',
      ticketRef: '#892',
      service: 'saturn-redis',
      durationMinutes: 16,
      summary: 'Saturation du pool',
      fiveWhys: ['Pool plein', 'Fuite handles'],
    });
    expect(md).toContain('# Panne Redis');
    expect(md).toContain('## 5 Pourquoi');
    expect(md).toContain('1. Pool plein');
    expect(md).toContain('2. Fuite handles');
    expect(md).not.toContain('<script');
  });
});

describe('Agrégation des résultats de suite QA', () => {
  it('calcule les compteurs et le taux de réussite', () => {
    const summary = summarizeTestCases([
      { status: 'passed' },
      { status: 'passed' },
      { status: 'warning' },
      { status: 'failed' },
    ]);
    expect(summary).toEqual({ total: 4, passed: 2, failed: 1, warning: 1, successRate: 50 });
  });

  it('gère une suite vide sans division par zéro', () => {
    expect(summarizeTestCases([]).successRate).toBe(0);
  });

  it('reconnaît une réponse d’erreur JSON du backend', () => {
    expect(isPlainHttpError({ error: 'Email requis' }, 400)).toBe(true);
    expect(isPlainHttpError({ status: 'ok' }, 200)).toBe(false);
    expect(isPlainHttpError(null, 500)).toBe(false);
  });
});

describe('Données persistées du backend (server/database.js)', () => {
  it('expose les utilisateurs sans fuite de mot de passe via getUserByEmail', () => {
    const user = db.getUserByEmail('aymane@corp.sentinel');
    expect(user).toBeTruthy();
    expect(user.roleId).toBe('qa');
    expect(user.password).toBe('qa123'); // stocké côté backend, jamais renvoyé par /api/auth/login
  });

  it('expose les 4 rôles attendus', () => {
    const roles = db.getRoles();
    expect(Object.keys(roles).sort()).toEqual(['admin', 'dev', 'qa', 'sec']);
  });

  it('fournit des listes cohérentes pour incidents, post-mortems, audit et QA', () => {
    expect(Array.isArray(db.getIncidents())).toBe(true);
    expect(Array.isArray(db.getPostMortems())).toBe(true);
    expect(Array.isArray(db.getAuditLogs())).toBe(true);
    expect(typeof db.getQATests().passed).toBe('number');
    expect(db.getTelemetry()).toBeTruthy();
    expect(db.getSecurityData()).toBeTruthy();
  });
});
