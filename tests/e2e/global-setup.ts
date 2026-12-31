import { execSync } from 'node:child_process';
import { resolve } from 'node:path';

/**
 * The backend keeps its per-IP rate limits (200 per 15 minutes) in memory, so a second QA run in
 * that window would get 429. Restarting it resets the counters; data and volumes are untouched.
 */
export default function globalSetup(): void {
  if (!['QA_F1', 'QA_F2', 'QA_F3', 'QA_F4', 'QA_F5', 'QA_F6', 'QA_F7'].some((flag) => process.env[flag]))
    return;
  const options = { cwd: resolve(__dirname, '../..'), stdio: 'pipe' } as const;
  execSync('docker compose restart backend', options);
  execSync('docker compose up -d --no-deps --wait backend', options);
}
