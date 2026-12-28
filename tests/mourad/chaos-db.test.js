/**
 * Tests de résilience (Chaos synthétique) & BDD – Sentinel DevOps (Mourad / SRE)
 * Environnement local isolé uniquement : http://127.0.0.1:5000
 *
 * Vérifie les 4 endpoints (/api/health, /api/database/status, /api/qa/stats, /api/incidents),
 * injecte 3 pannes synthétiques via POST /api/qa/chaos-inject, contrôle la remontée
 * des incidents P1 dans la War Room, puis la résolution et le retour à la normale.
 *
 * Exécution : node tests/mourad/chaos-db.test.js
 * Résultat : tests/mourad/results/chaos-db-results.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.API_BASE_URL || 'http://127.0.0.1:5000';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, 'results', 'chaos-db-results.json');

const SCENARIOS = [
  { type: 'memory_leak', description: 'Simulation saturation Heap V8 (isolé local)', projectName: 'AbsenceCore' },
  { type: 'network_latency', description: 'Simulation latence réseau inter-services +350ms (isolé local)', projectName: 'Sentinel-Gateway' },
  { type: 'redis_packet_loss', description: 'Simulation perte de paquets cache 15% (isolé local)', projectName: 'Sentinel-Cache' },
];

async function api(method, url, body) {
  const started = Date.now();
  const res = await fetch(`${BASE}${url}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const latencyMs = Date.now() - started;
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, latencyMs };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const report = {
  executedAt: new Date().toISOString(),
  target: BASE,
  environment: 'local isolé (backend Express 127.0.0.1:5000, PostgreSQL local / fallback JSON)',
  endpoints: null,
  preCheck: null,
  scenarios: [],
  postCheck: null,
  overall: null,
};

try {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });

  // 1. Contrôle des 4 endpoints
  const [health, db, qa, incidents] = await Promise.all([
    api('GET', '/api/health'),
    api('GET', '/api/database/status'),
    api('GET', '/api/qa/stats'),
    api('GET', '/api/incidents'),
  ]);
  assert(health.status === 200 && health.data.status === 'ok', '/api/health KO');
  assert(db.status === 200 && Boolean(db.data.engine), '/api/database/status KO');
  assert(qa.status === 200 && qa.data !== null, '/api/qa/stats KO');
  assert(incidents.status === 200 && Array.isArray(incidents.data), '/api/incidents KO');
  report.endpoints = {
    health: { status: health.status, statusText: health.data.status, version: health.data.version, latencyMs: health.latencyMs },
    databaseStatus: { status: db.status, engine: db.data.engine, postgresqlConnected: db.data.postgresql?.connected, localJsonActive: db.data.localJson?.active, latencyMs: db.latencyMs },
    qaStats: { status: qa.status, latencyMs: qa.latencyMs, keys: Object.keys(qa.data || {}) },
    incidents: { status: incidents.status, count: incidents.data.length, latencyMs: incidents.latencyMs },
  };
  report.preCheck = { health: report.endpoints.health, incidentsCountBefore: incidents.data.length };
  console.log('[ENDPOINTS OK] /api/health, /api/database/status, /api/qa/stats, /api/incidents -> HTTP 200');
  console.log(`[DB] engine=${db.data.engine}, PostgreSQL=${db.data.postgresql?.connected}, localJson.active=${db.data.localJson?.active}`);

  // 2. Injections Chaos + remontée War Room + récupération
  for (const scenario of SCENARIOS) {
    const inject = await api('POST', '/api/qa/chaos-inject', scenario);
    assert(inject.status === 201, `Injection ${scenario.type} : HTTP ${inject.status} attendu 201`);
    assert(inject.data.success === true, `Injection ${scenario.type} : success !== true`);
    const incident = inject.data.incident;
    assert(incident && incident.id, `Injection ${scenario.type} : identifiant manquant`);
    assert(incident.priority === 'P1' && incident.status === 'investigating', `Incident ${incident.id} : P1/investigating attendu`);
    assert(String(incident.title).includes('Chaos Engineering'), `Incident ${incident.id} : titre Chaos attendu`);

    const detail = await api('GET', `/api/incidents/${encodeURIComponent(incident.id)}`);
    const messages = await api('GET', `/api/incidents/${encodeURIComponent(incident.id)}/messages`);
    const list = await api('GET', '/api/incidents');
    const visibleWarRoom = detail.status === 200 && Array.isArray(list.data) && list.data.some((i) => i.id === incident.id);
    assert(visibleWarRoom && messages.status === 200, `War Room : incident ${incident.id} non visible`);

    const entry = {
      type: scenario.type,
      description: scenario.description,
      projectName: scenario.projectName,
      injectLatencyMs: inject.latencyMs,
      incidentId: incident.id,
      incidentTitle: incident.title,
      priority: incident.priority,
      statusAfterInjection: incident.status,
      visibleInWarRoom: visibleWarRoom,
      warRoomMessagesStatus: messages.status,
      recoveryStatus: null,
      recoveryLatencyMs: null,
      healthAfterRecovery: null,
    };
    report.scenarios.push(entry);
    console.log(`[CHAOS OK] ${scenario.type} -> ${incident.id} (${incident.priority}, ${incident.status}) visible War Room = ${visibleWarRoom}`);

    const patch = await api('PATCH', `/api/incidents/${encodeURIComponent(incident.id)}`, { status: 'resolved' });
    assert(patch.status === 200 && patch.data.status === 'resolved', `Résolution ${incident.id} KO`);
    const healthAfter = await api('GET', '/api/health');
    assert(healthAfter.status === 200 && healthAfter.data.status === 'ok', `Health post-résolution KO (${scenario.type})`);
    entry.recoveryStatus = patch.data.status;
    entry.recoveryLatencyMs = patch.latencyMs;
    entry.healthAfterRecovery = `${healthAfter.data.status} (${healthAfter.latencyMs}ms)`;
    console.log(`[RECOVERY OK] ${incident.id} -> resolved, /api/health = ${healthAfter.data.status} (${healthAfter.latencyMs}ms)`);
  }

  const auditLogs = await api('GET', '/api/audit-logs');
  const chaosLogs = Array.isArray(auditLogs.data)
    ? auditLogs.data.filter((l) => String(l.action || '').includes('Chaos')).length
    : 0;
  const incidentsAfter = await api('GET', '/api/incidents');
  const healthFinal = await api('GET', '/api/health');
  report.postCheck = {
    health: { status: healthFinal.status, statusText: healthFinal.data.status },
    incidentsCountAfter: incidentsAfter.data.length,
    chaosAuditLogsCount: chaosLogs,
  };
  report.overall = 'PASS';
  console.log(`[FINAL] incidents après = ${incidentsAfter.data.length}, logs audit Chaos = ${chaosLogs}, health = ${healthFinal.data.status}`);
  console.log('RESULTAT GLOBAL : PASS');
} catch (err) {
  report.overall = `FAIL: ${err.message}`;
  console.error('[ECHEC] Chaos & BDD :', err.message);
  process.exitCode = 1;
} finally {
  fs.writeFileSync(OUT, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`Enregistre : ${OUT}`);
}
