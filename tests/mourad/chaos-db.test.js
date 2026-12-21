const BASE = 'http://localhost:5000';

async function runChaosTest() {
  const res = await fetch(`${BASE}/api/qa/chaos-inject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'memory_leak',
      description: 'Test saturation Heap V8',
      projectName: 'AbsenceCore',
    }),
  });
  const data = await res.json();
  console.log('Incident War Room créé :', data.incident.id);
}

runChaosTest();
