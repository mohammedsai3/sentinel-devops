// Contrats API REST - Périmètre QA fonctionnel (Aymene Farsi)
// Guide : https://github.com/mohammedsai3/sentinel-devops
import { describe, it, expect } from 'vitest';

const BASE = process.env.API_BASE_URL || 'http://127.0.0.1:5000';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  let body;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body };
}

describe('Contrats API Sentinel DevOps (8 endpoints du guide)', () => {
  it('GET /api/health renvoie le statut et les stats de base', async () => {
    const { status, body } = await request('/api/health');
    expect(status).toBe(200);
    expect(body.status).toBe('ok');
    expect(typeof body.uptimeSeconds).toBe('number');
    expect(body.databaseStats).toHaveProperty('usersCount');
    expect(body.databaseStats).toHaveProperty('incidentsCount');
  });

  it('GET /api/database/status renvoie le moteur et le fallback hybride', async () => {
    const { status, body } = await request('/api/database/status');
    expect(status).toBe(200);
    expect(['PostgreSQL', 'JSON Persistent Store']).toContain(body.engine);
    expect(body.postgresql.port).toBe(5432);
    expect(body.localJson.active).toBe(true);
  });

  it('GET /api/qa/stats renvoie les statistiques et suites QA', async () => {
    const { status, body } = await request('/api/qa/stats');
    expect(status).toBe(200);
    expect(typeof body.passed).toBe('number');
    expect(typeof body.failed).toBe('number');
    expect(typeof body.coverage).toBe('number');
    expect(Array.isArray(body.suites)).toBe(true);
    expect(body.suites.length).toBeGreaterThan(0);
  });

  it('POST /api/qa/run-project-tests exécute une suite dynamique sur un projet importé', async () => {
    const { status, body } = await request('/api/qa/run-project-tests', {
      method: 'POST',
      body: JSON.stringify({
        projectName: 'AbsenceCore',
        suiteName: 'Contract & Jest Unit Tests',
        files: [
          { name: 'app.ts', path: 'src/app.ts' },
          { name: 'api.ts', path: 'src/services/api.ts' },
        ],
      }),
    });
    expect(status).toBe(200);
    expect(Array.isArray(body.testCases)).toBe(true);
    expect(body.testCases.length).toBeGreaterThan(0);
    expect(typeof body.passedCount).toBe('number');
    expect(typeof body.successRate).toBe('number');
  });

  it('POST /api/qa/run lance une suite nommée', async () => {
    const { status, body } = await request('/api/qa/run', {
      method: 'POST',
      body: JSON.stringify({ suite: 'Playwright E2E' }),
    });
    expect(status).toBe(200);
    expect(body.success).toBe(true);
    // Le backend renvoie les statistiques QA dans un objet "tests" contenant "suites"
    expect(body.tests).toBeTruthy();
    expect(typeof body.tests.passed).toBe('number');
    expect(Array.isArray(body.tests.suites)).toBe(true);
    expect(body.tests.suites.length).toBeGreaterThan(0);
  });

  it('POST /api/qa/chaos-inject crée un incident War Room', async () => {
    const { status, body } = await request('/api/qa/chaos-inject', {
      method: 'POST',
      body: JSON.stringify({
        type: 'memory_leak',
        description: 'Saturation Heap V8 sur AbsenceService (test QA)',
        projectName: 'AbsenceCore',
      }),
    });
    expect(status).toBe(201);
    expect(body.success).toBe(true);
    expect(body.incident).toHaveProperty('id');
    expect(body.incident.priority).toBe('P1');
  });

  it('GET /api/incidents liste les incidents et POST en crée un', async () => {
    const list = await request('/api/incidents');
    expect(list.status).toBe(200);
    expect(Array.isArray(list.body)).toBe(true);
    expect(list.body.length).toBeGreaterThan(0);

    const created = await request('/api/incidents', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Incident QA fonctionnel - contrôle contrat',
        service: 'qa-gateway',
        cluster: 'k8s-prod-eu1',
        priority: 'P2',
        description: 'Création dynamique lors de la validation API',
        assignee: 'Aymane (QA)',
      }),
    });
    expect(created.status).toBe(201);
    expect(created.body).toHaveProperty('id');
    expect(created.body.title).toContain('Incident QA fonctionnel');
  });

  it('GET /api/postmortems liste les post-mortems et POST en crée un', async () => {
    const list = await request('/api/postmortems');
    expect(list.status).toBe(200);
    expect(Array.isArray(list.body)).toBe(true);
    expect(list.body.length).toBeGreaterThan(0);

    const created = await request('/api/postmortems', {
      method: 'POST',
      body: JSON.stringify({
        ticketRef: '#QA-PM-1',
        title: 'Post-Mortem QA validation API',
        service: 'qa-gateway',
        durationMinutes: 5,
        category: 'Qualité Logicielle',
        authorAi: 'QA fonctionnel',
        summary: 'Validation du contrat POST /api/postmortems.',
      }),
    });
    expect(created.status).toBe(201);
    expect(created.body).toHaveProperty('id');
    expect(created.body.title).toContain('Post-Mortem QA');
  });

  it('POST /api/auth/login valide les identifiants et refuse un mot de passe invalide', async () => {
    const ok = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'aymane@corp.sentinel', password: 'qa123' }),
    });
    expect(ok.status).toBe(200);
    expect(ok.body.success).toBe(true);
    expect(ok.body.user.roleId).toBe('qa');
    expect(ok.body.user.password).toBeUndefined();

    const ko = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'aymane@corp.sentinel', password: 'mauvais' }),
    });
    expect(ko.status).toBe(401);
  });
});
