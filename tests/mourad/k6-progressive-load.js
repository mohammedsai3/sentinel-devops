/**
 * Test de charge progressif K6 – Sentinel DevOps (Mourad, SRE Perf & Résilience)
 * Cible : backend Express local (http://127.0.0.1:5000)
 *
 * Exécution :
 *   k6 run --summary-export tests/mourad/results/k6-summary.json tests/mourad/k6-progressive-load.js
 *
 * Mesures : temps de réponse, p95, taux de réussite, taux d'erreur, débit (RPS).
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const BASE_URL = __ENV.API_BASE_URL || 'http://127.0.0.1:5000';

const healthLatency = new Trend('health_latency_ms', true);
const dbLatency = new Trend('db_status_latency_ms', true);
const successRate = new Rate('requests_success');

export const options = {
  stages: [
    { duration: '10s', target: 10 },   // Montée en charge douce
    { duration: '20s', target: 50 },   // Charge nominale
    { duration: '20s', target: 100 },  // Montée en charge soutenue
    { duration: '10s', target: 0 },    // Descente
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
    'health: latence < 500ms': (r) => r.timings.duration < 500,
  });

  const dbStatus = http.get(`${BASE_URL}/api/database/status`, { tags: { endpoint: 'database_status' } });
  dbLatency.add(dbStatus.timings.duration);

  const okDb = check(dbStatus, {
    'database/status: HTTP 200': (r) => r.status === 200,
    'database/status: moteur renseigné': (r) => Boolean(r.json('engine')),
  });

  const incidents = http.get(`${BASE_URL}/api/incidents`, { tags: { endpoint: 'incidents' } });
  const okIncidents = check(incidents, {
    'incidents: HTTP 200': (r) => r.status === 200,
    'incidents: tableau JSON': (r) => Array.isArray(r.json()),
  });

  successRate.add(okHealth && okDb && okIncidents);
  sleep(0.5);
}
