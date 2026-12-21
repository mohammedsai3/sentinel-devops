import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 50,
  duration: '30s',
};

export default function () {
  const res = http.get('http://localhost:5000/api/health');
  check(res, {
    'status est 200': (r) => r.status === 200,
    'latence < 200ms': (r) => r.timings.duration < 200,
  });
  sleep(1);
}
