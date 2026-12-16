// Fetch the git submodules (agent-bundler, http-load-testing) when the checkout
// lacks them (Cloudflare Workers Builds clones without submodules). Runs before every build.
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const submodules = [
  { path: 'agent-bundler', marker: 'src/core/index.ts' },
  { path: 'http-load-testing', marker: 'src/core/index.ts' },
];
const markerOf = (s) => fileURLToPath(new URL(`../${s.path}/${s.marker}`, import.meta.url));

const missing = submodules.filter((s) => !existsSync(markerOf(s)));
if (missing.length > 0) {
  console.log(`${missing.map((s) => s.path).join(', ')} submodule missing: running git submodule update --init --depth 1`);
  execFileSync('git', ['submodule', 'update', '--init', '--depth', '1', ...missing.map((s) => s.path)], { cwd: root, stdio: 'inherit' });
  for (const s of missing) {
    if (!existsSync(markerOf(s))) {
      console.error(`${s.path} submodule is still missing after git submodule update.`);
      process.exit(1);
    }
  }
}
