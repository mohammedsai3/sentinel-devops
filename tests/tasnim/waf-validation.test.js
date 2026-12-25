// Test : le WAF doit refuser les adresses IP invalides (backend lancé sur le port 5000)
const BASE = 'http://localhost:5000';

async function bloquer(ip) {
  const res = await fetch(`${BASE}/api/security/waf/block`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ip })
  });
  return res.status;
}

async function lancerTests() {
  const casInvalides = ['abc', '999.999.999.999', '1.2.3', '<script>alert(1)</script>'];
  let echecs = 0;

  for (const ip of casInvalides) {
    const statut = await bloquer(ip);
    const ok = statut === 400;
    if (!ok) echecs++;
    console.log(`${ok ? 'OK    ' : 'ÉCHEC '} IP invalide "${ip}" -> ${statut} (400 attendu)`);
  }

  console.log(echecs === 0 ? '\nTous les tests réussissent.' : `\n${echecs} test(s) en échec.`);
  process.exit(echecs === 0 ? 0 : 1);
}

lancerTests();