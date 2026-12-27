// Utilitaires QA fonctionnels (parsing de fichiers importés, contrôle des exports)
// Utilisés uniquement par la suite tests/aymen/ - aucune dépendance ajoutée au projet.

export function parseImportedFiles(rawFiles = []) {
  return rawFiles
    .filter((f) => f && typeof f.name === 'string' && f.name.trim().length > 0)
    .map((f) => ({
      name: f.name.trim(),
      path: (f.path || f.name).trim(),
      extension: f.name.includes('.') ? f.name.trim().split('.').pop().trim().toLowerCase() : '',
    }));
}

export function toCsvCell(value) {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(headers, rows) {
  return [headers.map(toCsvCell).join(','), ...rows.map((r) => r.map(toCsvCell).join(','))].join('\n');
}

export function buildMarkdownPostMortem(pm) {
  return [
    `# ${pm.title}`,
    '',
    `- Ticket : ${pm.ticketRef || pm.id}`,
    `- Service : ${pm.service || 'N/A'}`,
    `- Durée : ${pm.durationMinutes ?? 'N/A'} min`,
    '',
    '## Résumé',
    pm.summary || '',
    '',
    '## 5 Pourquoi',
    ...(Array.isArray(pm.fiveWhys) ? pm.fiveWhys.map((w, i) => `${i + 1}. ${w}`) : []),
  ].join('\n');
}

export function summarizeTestCases(testCases = []) {
  const passed = testCases.filter((t) => t.status === 'passed').length;
  const failed = testCases.filter((t) => t.status === 'failed').length;
  const warning = testCases.filter((t) => t.status === 'warning').length;
  return {
    total: testCases.length,
    passed,
    failed,
    warning,
    successRate: testCases.length ? Math.round((passed / testCases.length) * 100) : 0,
  };
}

export function isPlainHttpError(body, status) {
  return status >= 400 && typeof body === 'object' && body !== null && typeof body.error === 'string';
}
