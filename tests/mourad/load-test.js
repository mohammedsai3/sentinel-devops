import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 50 },
    { duration: '20s', target: 500 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<200'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const healthRes = http.get('http://localhost:5000/api/health');
  check(healthRes, {
    'health status est 200': (r) => r.status === 200,
    'health latence < 200ms': (r) => r.timings.duration < 200,
  });

  const dbRes = http.get('http://localhost:5000/api/database/status');
  check(dbRes, {
    'db status est 200': (r) => r.status === 200,
  });

  sleep(1);
}
