/**
 * Test de charge progressif K6 – Sentinel DevOps (Mourad / SRE)
 * Couvre les 4 endpoints demandés :
 *   GET /api/health, GET /api/database/status, GET /api/qa/stats, GET /api/incidents
 *
 * Montée progressive volontairement prudente (5 -> 20 -> 40 VUs) sur poste 8 Go
 * avec PostgreSQL local en conteneur ; aucune surcharge de l'environnement partagé.
 *
 * Exécution :
 *   k6 run --summary-export tests/mourad/results/load-test-summary.json tests/mourad/load-test.js
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const BASE_URL = __ENV.API_BASE_URL || 'http://127.0.0.1:5000';

const healthLatency = new Trend('health_latency_ms', true);
const dbLatency = new Trend('db_status_latency_ms', true);
const qaLatency = new Trend('qa_stats_latency_ms', true);
const incidentsLatency = new Trend('incidents_latency_ms', true);
const successRate = new Rate('requests_success');

export const options = {
  stages: [
    { duration: '10s', target: 5 },   // Charge faible initiale
    { duration: '15s', target: 20 },  // Montée modérée
    { duration: '15s', target: 40 },  // Charge soutenue (limite prudente locale)
    { duration: '10s', target: 0 },   // Descente
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    requests_success: ['rate>0.99'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export default function () {
  const health = http.get(`${BASE_URL}/api/health`, { tags: { endpoint: 'health' } });
  healthLatency.add(health.timings.duration);
  const okHealth = check(health, {
    'health: HTTP 200': (r) => r.status === 200,
    'health: status ok': (r) => r.json('status') === 'ok',
  });

  const dbStatus = http.get(`${BASE_URL}/api/database/status`, { tags: { endpoint: 'database_status' } });
  dbLatency.add(dbStatus.timings.duration);
  const okDb = check(dbStatus, {
    'database/status: HTTP 200': (r) => r.status === 200,
    'database/status: moteur renseigné': (r) => Boolean(r.json('engine')),
  });

  const qaStats = http.get(`${BASE_URL}/api/qa/stats`, { tags: { endpoint: 'qa_stats' } });
  qaLatency.add(qaStats.timings.duration);
  const okQa = check(qaStats, {
    'qa/stats: HTTP 200': (r) => r.status === 200,
    'qa/stats: réponse JSON': (r) => r.json() !== null,
  });

  const incidents = http.get(`${BASE_URL}/api/incidents`, { tags: { endpoint: 'incidents' } });
  incidentsLatency.add(incidents.timings.duration);
  const okIncidents = check(incidents, {
    'incidents: HTTP 200': (r) => r.status === 200,
    'incidents: tableau JSON': (r) => Array.isArray(r.json()),
  });

  successRate.add(okHealth && okDb && okQa && okIncidents);
  sleep(0.4);
}
