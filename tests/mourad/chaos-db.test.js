import assert from 'node:assert/strict';

const BASE = process.env.API_BASE_URL || 'http://127.0.0.1:5000';

const CHAOS_SCENARIOS = [
  {
    type: 'memory_leak',
    description: 'Test saturation Heap V8',
    projectName: 'AbsenceCore',
  },
  {
    type: 'network_latency',
    description: 'Test latence réseau inter-services (+350ms)',
    projectName: 'Sentinel-Gateway',
  },
  {
    type: 'redis_packet_loss',
    description: 'Test perte de paquets Redis Cluster (15%)',
    projectName: 'Sentinel-Cache',
  },
];

async function testHealth() {
  const res = await fetch(`${BASE}/api/health`);
  assert.equal(res.status, 200, '/api/health doit répondre 200');
  const data = await res.json();
  assert.equal(data.status, 'ok', 'status health doit être ok');
  console.log('[OK] /api/health :', data.status);
}

async function testDatabaseStatus() {
  const res = await fetch(`${BASE}/api/database/status`);
  assert.equal(res.status, 200, '/api/database/status doit répondre 200');
  const data = await res.json();
  assert.ok(
    data.engine === 'PostgreSQL' || data.engine === 'JSON Persistent Store',
    `Moteur BDD inattendu : ${data.engine}`
  );
  assert.equal(data.postgresql.port, 5432, 'Port PostgreSQL attendu : 5432');
  assert.equal(data.localJson.active, true, 'Fallback JSON hybride doit être actif');
  console.log(
    `[OK] /api/database/status : engine=${data.engine}, pgConnected=${data.postgresql.connected}, port=${data.postgresql.port}`
  );
}

async function runChaosTests() {
  for (const scenario of CHAOS_SCENARIOS) {
    const res = await fetch(`${BASE}/api/qa/chaos-inject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(scenario),
    });
    assert.equal(res.status, 201, `Chaos ${scenario.type} doit retourner 201`);
    const data = await res.json();
    assert.equal(data.success, true, `Chaos ${scenario.type} success=true attendu`);
    assert.ok(data.incident?.id, `Incident War Room manquant pour ${scenario.type}`);
    console.log(`[OK] Incident War Room créé (${scenario.type}) :`, data.incident.id);
  }
}

async function main() {
  await testHealth();
  await testDatabaseStatus();
  await runChaosTests();
  console.log('Tous les tests Chaos & BDD Mourad ont réussi.');
}

main().catch((err) => {
  console.error('[ECHEC] Test Chaos & BDD :', err);
  process.exit(1);
});
