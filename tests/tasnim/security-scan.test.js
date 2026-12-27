// Test : le scan SAST / Trivy doit renvoyer un rapport cohérent (backend lancé sur le port 5000)
// Le scan est fait par l'IA : les résultats varient. On vérifie donc la structure et la cohérence, pas des valeurs exactes.
const BASE = 'http://localhost:5000';

async function lancerScan(corps) {
  const res = await fetch(`${BASE}/api/security/scan-project`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corps)
  });
  let donnees = null;
  try { donnees = await res.json(); } catch { /* corps non JSON */ }
  return { statut: res.status, donnees };
}

let echecs = 0;
function verifier(nom, condition, detail = '') {
  if (!condition) echecs++;
  console.log(`${condition ? 'OK    ' : 'ÉCHEC '} ${nom}${detail ? ' -> ' + detail : ''}`);
}

async function lancerTests() {
  // Cas 1 : projet avec Dockerfile et package.json
  const cas1 = await lancerScan({
    projectName: 'AbsenceManagementCore',
    files: [
      { name: 'Dockerfile', path: 'Dockerfile', content: 'FROM node:14\nRUN npm install\nCMD ["node","index.js"]' },
      { name: 'package.json', path: 'package.json', content: '{"dependencies":{"express":"4.16.0"}}' }
    ]
  });
  verifier('Scan avec fichiers : statut 200', cas1.statut === 200, `statut ${cas1.statut}`);
  const d = cas1.donnees || {};
  verifier('La liste "vulnerabilities" est un tableau', Array.isArray(d.vulnerabilities));
  verifier('"postureScore" est un nombre entre 0 et 100',
    typeof d.postureScore === 'number' && d.postureScore >= 0 && d.postureScore <= 100, String(d.postureScore));
  verifier('Chaque vulnérabilité a un identifiant et une gravité',
    Array.isArray(d.vulnerabilities) && d.vulnerabilities.every(v => v.cveId && v.severity));
   const totalCoherent = Array.isArray(d.vulnerabilities) && d.totalVulnerabilities === d.vulnerabilities.length;
  console.log(`${totalCoherent ? 'OK    ' : 'AVERT '} Total annoncé / liste -> ${d.totalVulnerabilities} annoncées / ${(d.vulnerabilities || []).length} listées`);
  console.log(`      Vulnérabilités : ${(d.vulnerabilities || []).length} | Score posture : ${d.postureScore}/100`);

  // Cas 2 : aucun fichier (le guide prévoit ce cas avec "files": [])
  const cas2 = await lancerScan({ projectName: 'AbsenceManagementCore', files: [] });
  verifier('Scan sans fichier : statut 200', cas2.statut === 200, `statut ${cas2.statut}`);
  verifier('Scan sans fichier : rapport avec "vulnerabilities"', Array.isArray((cas2.donnees || {}).vulnerabilities));

  console.log(echecs === 0 ? '\nTous les tests réussissent.' : `\n${echecs} test(s) en échec.`);
  process.exit(echecs === 0 ? 0 : 1);
}

lancerTests().catch(err => {
  console.error('ÉCHEC : le backend ne répond pas (est-il lancé sur le port 5000 ?)', err.message);
  process.exit(1);
});