/**
 * Vérification PostgreSQL & mode fallback – Sentinel DevOps (Mourad)
 *
 * Contrôle :
 *   - connexion TCP/PG sur PGHOST:PGPORT (défaut localhost:5432)
 *   - version du serveur et base courante
 *   - présence des 9 tables sentinel_* attendues (npm run db:init)
 *   - état du fallback JSON hybride via /api/database/status et server/data/db.json
 *
 * Exécution : node tests/mourad/postgres-check.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = path.join(__dirname, 'results');
const OUT_FILE = path.join(OUT_DIR, 'postgres-results.json');
const API_BASE = process.env.API_BASE_URL || 'http://127.0.0.1:5000';

const EXPECTED_TABLES = [
  'sentinel_users',
  'sentinel_roles',
  'sentinel_incidents',
  'sentinel_ticket_messages',
  'sentinel_audit_logs',
  'sentinel_postmortems',
  'sentinel_projects',
  'sentinel_security_scans',
  'sentinel_qa_runs',
];

const cfg = {
  host: process.env.PGHOST || 'localhost',
  port: parseInt(process.env.PGPORT || '5432', 10),
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
  database: process.env.PGDATABASE || 'sentinel_db',
  connectionTimeoutMillis: 2000,
};

const report = {
  executedAt: new Date().toISOString(),
  config: { host: cfg.host, port: cfg.port, user: cfg.user, database: cfg.database, passwordMasked: true },
  connection: null,
  tables: null,
  fallback: null,
  overall: null,
};

async function checkFallback() {
  const dbFile = path.join(REPO_ROOT, 'server', 'data', 'db.json');
  const raw = JSON.parse(fs.readFileSync(dbFile, 'utf-8'));
  const res = await fetch(`${API_BASE}/api/database/status`);
  const data = await res.json();
  const ok = res.status === 200 && data.localJson?.active === true && Boolean(data.engine);
  return {
    status: ok ? 'PASS' : 'FAIL',
    apiHttpStatus: res.status,
    engineReported: data.engine,
    postgresqlConnected: data.postgresql?.connected,
    postgresqlError: data.postgresql?.error || null,
    localJsonActive: data.localJson?.active,
    localJsonCounts: data.localJson,
    dbJsonFileValid: true,
    dbJsonKeys: Object.keys(raw),
  };
}

try {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log(`Test connexion PostgreSQL : ${cfg.host}:${cfg.port}/${cfg.database} (utilisateur ${cfg.user})`);

  const client = new pg.Client(cfg);
  try {
    const started = Date.now();
    await client.connect();
    const connectMs = Date.now() - started;
    const v = await client.query('SELECT version(), current_database(), current_user;');
    report.connection = {
      status: 'PASS',
      connectMs,
      version: v.rows[0].version,
      currentDatabase: v.rows[0].current_database,
      currentUser: v.rows[0].current_user,
    };
    console.log(`[OK] Connexion PostgreSQL (${connectMs}ms) : ${v.rows[0].version}`);

    const t = await client.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE 'sentinel_%' ORDER BY table_name;`
    );
    const found = t.rows.map((r) => r.table_name);
    const missing = EXPECTED_TABLES.filter((name) => !found.includes(name));
    report.tables = {
      status: missing.length === 0 ? 'PASS' : 'FAIL',
      expectedCount: EXPECTED_TABLES.length,
      foundCount: found.length,
      found,
      missing,
    };
    console.log(`[TABLES] ${found.length}/${EXPECTED_TABLES.length} tables sentinel_* trouvées`);
    if (missing.length) console.log(`[TABLES] Manquantes : ${missing.join(', ')}`);
  } catch (err) {
    report.connection = { status: 'FAIL', error: err.message, code: err.code || null };
    report.tables = { status: 'NON EXÉCUTÉ', reason: 'Connexion PostgreSQL indisponible' };
    console.log(`[INFO] PostgreSQL non joignable : ${err.message}`);
  } finally {
    try { await client.end(); } catch {}
  }

  report.fallback = await checkFallback();
  console.log(`[FALLBACK] ${report.fallback.status} : moteur=${report.fallback.engineReported}, localJson.active=${report.fallback.localJsonActive}`);

  report.overall = report.fallback.status === 'PASS'
    ? (report.connection?.status === 'PASS' && report.tables?.status === 'PASS' ? 'PASS' : 'PARTIEL (fallback actif)')
    : 'FAIL';
  fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`Résultats enregistrés : ${OUT_FILE}`);
} catch (err) {
  report.overall = `FAIL: ${err.message}`;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2), 'utf-8');
  console.error('[ECHEC] Vérification BDD :', err.message);
  process.exitCode = 1;
}
