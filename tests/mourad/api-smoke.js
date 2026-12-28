/**
 * Contrôle de santé des 4 endpoints API – Sentinel DevOps (Mourad / SRE)
 *   GET /api/health · /api/database/status · /api/qa/stats · /api/incidents
 *
 * Exécution : node tests/mourad/api-smoke.js
 * Résultat : tests/mourad/results/api-smoke-results.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.API_BASE_URL || 'http://127.0.0.1:5000';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, 'results', 'api-smoke-results.json');

async function getEndpoint(route) {
  const started = Date.now();
  const res = await fetch(`${BASE}${route}`);
  const latencyMs = Date.now() - started;
  const data = await res.json().catch(() => null);
  return { route, status: res.status, latencyMs, data };
}

const checks = [];
let overall = 'PASS';

console.log('=== CONTROLE DE SANTE API (local isole) ===');
console.log(`Cible : ${BASE}`);

try {
  const health = await getEndpoint('/api/health');
  const okHealth = health.status === 200 && health.data?.status === 'ok';
  checks.push({ ...health, ok: okHealth, version: health.data?.version });
  console.log(`[${okHealth ? 'OK' : 'KO'}] GET /api/health -> HTTP ${health.status}, status=${health.data?.status}, ${health.latencyMs}ms`);

  const db = await getEndpoint('/api/database/status');
  const okDb = db.status === 200 && Boolean(db.data?.engine) && db.data?.localJson?.active === true;
  checks.push({ ...db, ok: okDb, engine: db.data?.engine, postgresqlConnected: db.data?.postgresql?.connected });
  console.log(`[${okDb ? 'OK' : 'KO'}] GET /api/database/status -> HTTP ${db.status}, engine=${db.data?.engine}, localJson.active=${db.data?.localJson?.active}, ${db.latencyMs}ms`);
  if (db.data?.postgresql?.version) console.log(`         PostgreSQL : ${db.data.postgresql.version}`);

  const qa = await getEndpoint('/api/qa/stats');
  const okQa = qa.status === 200 && qa.data !== null;
  checks.push({ ...qa, ok: okQa, keys: qa.data && typeof qa.data === 'object' ? Object.keys(qa.data) : [] });
  console.log(`[${okQa ? 'OK' : 'KO'}] GET /api/qa/stats -> HTTP ${qa.status}, ${qa.latencyMs}ms, champs=${JSON.stringify(qa.data)}`.slice(0, 220));

  const incidents = await getEndpoint('/api/incidents');
  const okIncidents = incidents.status === 200 && Array.isArray(incidents.data);
  checks.push({ ...incidents, ok: okIncidents, incidentsCount: Array.isArray(incidents.data) ? incidents.data.length : null });
  console.log(`[${okIncidents ? 'OK' : 'KO'}] GET /api/incidents -> HTTP ${incidents.status}, ${incidents.latencyMs}ms, incidents=${incidents.data?.length}`);

  if (checks.some((c) => !c.ok)) overall = 'FAIL';
  console.log(`RESULTAT GLOBAL : ${overall}`);
} catch (err) {
  overall = `FAIL: ${err.message}`;
  console.error('[ECHEC]', err.message);
  process.exitCode = 1;
} finally {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ executedAt: new Date().toISOString(), target: BASE, overall, checks }, null, 2), 'utf-8');
  console.log(`Enregistre : ${OUT}`);
}
