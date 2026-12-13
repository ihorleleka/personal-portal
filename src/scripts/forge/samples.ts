// Quick samples on the Forge hub: bundle files in src/data/forge-samples, read
// at build time, validated with the core (a test fails on any issue) and
// encoded as share links. Nothing here runs in the browser.
import { assembleBundle, encodeLink, lifecycleAction, manifestView, splitBundle, validateBundle } from '@agent-bundler/core';
import type { Bundle, Issue, PackageEntry } from '@agent-bundler/core';
import { samples } from '../../data/forge.ts';
import type { Sample } from '../../data/forge.ts';

export interface LoadedSample {
  sample: Sample;
  bundle: Bundle;
  issues: Issue[];
  /** `b=1.…`, without the leading `#`. */
  fragment: string;
  /** What the sample pulls in, over every repository, in document order. */
  summary: { packages: string[]; mcp: string[]; lifecycle: string[] };
}

/** The sample files, keyed by path relative to this module (Vite only; tests pass the files in). */
function sampleFiles(): Record<string, string> {
  return import.meta.glob('../../data/forge-samples/*.agentbundle.yaml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
}

const packageText = (p: PackageEntry): string =>
  p.kind === 'short' ? p.spec : p.kind === 'git' ? `${p.git}${p.path ? `/${p.path}` : ''}${p.ref ? `#${p.ref}` : ''}` : p.kind === 'local' ? p.path : '(see YAML)';

function summarize(b: Bundle): LoadedSample['summary'] {
  const out: LoadedSample['summary'] = { packages: [], mcp: [], lifecycle: [] };
  for (const repo of b.repos) {
    const v = manifestView(repo.doc);
    out.packages.push(...v.packages.map(packageText));
    out.mcp.push(...v.mcp.map((m) => (m.kind === 'other' ? '(see YAML)' : m.name)));
    for (const step of v.lifecycle) {
      // The command itself, never only the description: nothing that runs at install time stays unseen.
      if (step.type === 'other') {
        out.lifecycle.push(`${step.event}: (see YAML)`);
        continue;
      }
      const what = lifecycleAction(step);
      const note = what && step.description ? ` — ${step.description}` : '';
      out.lifecycle.push(`${step.event}: ${what ?? '(see YAML)'}${note}`);
    }
  }
  return out;
}

/** Every sample listed in `samples`, in that order. A listed sample without a file throws. */
export async function loadSamples(files: Record<string, string> = sampleFiles()): Promise<LoadedSample[]> {
  return Promise.all(
    samples.map(async (sample) => {
      const key = Object.keys(files).find((k) => k.endsWith(`/${sample.id}.agentbundle.yaml`));
      if (!key) throw new Error(`no file for sample ${sample.id}`);
      const split = splitBundle(files[key]!);
      if (!split.bundle) throw new Error(`sample ${sample.id}: ${split.issues.map((i) => i.message).join('; ')}`);
      const bundle = split.bundle;
      const issues = [...split.issues, ...validateBundle(bundle)];
      if (issues.length) throw new Error(`sample ${sample.id}: ${issues[0]!.message}`);
      const fragment = await encodeLink(assembleBundle(bundle));
      return { sample, bundle, issues, fragment, summary: summarize(bundle) };
    }),
  );
}
