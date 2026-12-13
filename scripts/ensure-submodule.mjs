// Fetch the agent-bundler submodule when the checkout lacks it (Cloudflare
// Workers Builds clones without submodules). Runs before every build.
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const marker = fileURLToPath(new URL('../agent-bundler/src/core/index.ts', import.meta.url));

if (!existsSync(marker)) {
  console.log('agent-bundler submodule missing: running git submodule update --init --depth 1');
  execFileSync('git', ['submodule', 'update', '--init', '--depth', '1'], { cwd: root, stdio: 'inherit' });
  if (!existsSync(marker)) {
    console.error('agent-bundler submodule is still missing after git submodule update.');
    process.exit(1);
  }
}
