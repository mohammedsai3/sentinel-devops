/**
 * Tests de résilience / Chaos Engineering – Sentinel DevOps (Mourad)
 * Environnement local isolé uniquement : http://127.0.0.1:5000
 *
 * Injecte des pannes SYNTHÉTIQUES via /api/qa/chaos-inject (aucune panne destructive),
 * vérifie la remontée des incidents dans la War Room, puis le retour à la normale
 * (résolution des incidents et disponibilité persistante de /api/health).
 *
 * Exécution : node tests/mourad/resilience-test.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.API_BASE_URL || 'http://127.0.0.1:5000';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, 'results');
const OUT_FILE = path.join(OUT_DIR, 'resilience-results.json');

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
  environment: 'local isolé (clone local, backend Express sur port 5000)',
  preCheck: null,
  scenarios: [],
  recovery: null,
  postCheck: null,
  overall: null,
};

try {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 1. État initial
  const healthBefore = await api('GET', '/api/health');
  assert(healthBefore.status === 200 && healthBefore.data.status === 'ok', 'Health initial KO');
  const incidentsBefore = await api('GET', '/api/incidents');
  assert(incidentsBefore.status === 200 && Array.isArray(incidentsBefore.data), 'GET /api/incidents KO');
  report.preCheck = {
    health: { status: healthBefore.status, statusText: healthBefore.data.status, latencyMs: healthBefore.latencyMs },
    incidentsCountBefore: incidentsBefore.data.length,
  };
  console.log(`[PRE-CHECK] /api/health = ${healthBefore.data.status} (${healthBefore.latencyMs}ms), incidents avant = ${incidentsBefore.data.length}`);

  // 2. Injection des pannes synthétiques + vérification War Room
  for (const scenario of SCENARIOS) {
    const inject = await api('POST', '/api/qa/chaos-inject', scenario);
    assert(inject.status === 201, `Injection ${scenario.type} : HTTP ${inject.status} attendu 201`);
    assert(inject.data.success === true, `Injection ${scenario.type} : success !== true`);
    const incident = inject.data.incident;
    assert(incident && incident.id, `Injection ${scenario.type} : identifiant incident manquant`);
    assert(incident.priority === 'P1', `Incident ${incident.id} : priorité P1 attendue`);
    assert(incident.status === 'investigating', `Incident ${incident.id} : statut investigating attendu`);
    assert(incident.title.includes('Chaos Engineering'), `Incident ${incident.id} : titre Chaos attendu`);

    const fetched = await api('GET', `/api/incidents/${encodeURIComponent(incident.id)}`);
    assert(fetched.status === 200 && fetched.data.id === incident.id, `War Room : incident ${incident.id} non retrouvé`);

    const messages = await api('GET', `/api/incidents/${encodeURIComponent(incident.id)}/messages`);
    assert(messages.status === 200 && Array.isArray(messages.data), `War Room : messages KO pour ${incident.id}`);

    const incidentList = await api('GET', '/api/incidents');
    const presentInList = incidentList.data.some((i) => i.id === incident.id);
    assert(presentInList, `War Room : incident ${incident.id} absent de la liste`);

    const entry = {
      type: scenario.type,
      description: scenario.description,
      projectName: scenario.projectName,
      injectLatencyMs: inject.latencyMs,
      incidentId: incident.id,
      incidentTitle: incident.title,
      priority: incident.priority,
      statusAfterInjection: incident.status,
      visibleInWarRoom: presentInList,
      warRoomMessagesStatus: messages.status,
      warRoomMessagesCount: messages.data.length,
      recoveryStatus: null,
      recoveryLatencyMs: null,
      healthAfterRecovery: null,
    };
    report.scenarios.push(entry);
    console.log(`[CHAOS OK] ${scenario.type} -> incident ${incident.id} (${incident.priority}, ${incident.status}) visible War Room = ${presentInList}`);

    // 3. Retour à la normale : résolution de l'incident + health check
    const patch = await api('PATCH', `/api/incidents/${encodeURIComponent(incident.id)}`, { status: 'resolved' });
    assert(patch.status === 200 && patch.data.status === 'resolved', `Résolution ${incident.id} KO`);
    const healthAfter = await api('GET', '/api/health');
    assert(healthAfter.status === 200 && healthAfter.data.status === 'ok', `Health post-résolution KO (${scenario.type})`);
    entry.recoveryStatus = patch.data.status;
    entry.recoveryLatencyMs = patch.latencyMs;
    entry.healthAfterRecovery = `${healthAfter.data.status} (${healthAfter.latencyMs}ms)`;
    console.log(`[RECOVERY OK] ${incident.id} -> resolved, /api/health = ${healthAfter.data.status} (${healthAfter.latencyMs}ms)`);
  }

  // 4. Vérification finale
  const auditLogs = await api('GET', '/api/audit-logs');
  const chaosLogs = Array.isArray(auditLogs.data)
    ? auditLogs.data.filter((l) => String(l.action || '').includes('Chaos')).length
    : 0;
  const incidentsAfter = await api('GET', '/api/incidents');
  report.postCheck = {
    health: await api('GET', '/api/health').then((h) => ({ status: h.status, statusText: h.data.status })),
    incidentsCountAfter: incidentsAfter.data.length,
    chaosAuditLogsCount: chaosLogs,
  };
  report.overall = 'PASS';
  console.log(`[FINAL] incidents après = ${incidentsAfter.data.length}, logs audit Chaos = ${chaosLogs}`);
  console.log('Résultat global : PASS');
} catch (err) {
  report.overall = `FAIL: ${err.message}`;
  console.error('[ECHEC] Tests de résilience :', err.message);
  process.exitCode = 1;
} finally {
  fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`Résultats enregistrés : ${OUT_FILE}`);
}
