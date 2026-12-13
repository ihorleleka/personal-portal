<script lang="ts">
  // The review panel: what the bundle contains and what it will do, with risk
  // flags grouped by kind. It is the security surface for people opening
  // someone else's link, so flags come first and say plainly what they mean.
  // Flag labels quote bundle content: rendered as text only.
  import type { FlagKind, PackageItem, RepoItems, Review } from '@agent-bundler/core';
  import type { FlagsCopy, ReviewCopy } from '../../data/forge.ts';
  import { plural } from '../../scripts/forge/actions.ts';

  interface Props {
    copy: ReviewCopy;
    flags: FlagsCopy;
    review: Review;
    /** Errors not in `review` (YAML that does not parse). */
    extraErrors: number;
    repoNames: string[];
    /** A shared link was opened: unfinished drafts get a banner. */
    opened: boolean;
    id: string;
  }
  let { copy, flags, review, extraErrors, repoNames, opened, id }: Props = $props();

  const KINDS: FlagKind[] = ['unreadable', 'runs-command', 'lifecycle', 'possible-secret', 'insecure-source', 'local-path', 'unpinned', 'pre-approved'];
  const errors = $derived(review.errors + extraErrors);
  const groups = $derived(
    KINDS.map((kind) => ({ kind, items: review.flags.filter((f) => f.kind === kind) })).filter((g) => g.items.length),
  );
  const repoLabel = (i: number) => copy.inRepo.replace('{repo}', repoNames[i] || String(i + 1));
  /** Shorthand as written; git as `git@ref` or `git (no ref)`; local paths marked as such. */
  const packageText = (p: PackageItem): string =>
    p.kind === 'short' ? p.spec
    : p.kind === 'git' ? (p.ref ? `${p.git}@${p.ref}` : `${p.git} (${copy.noRef})`)
    : p.kind === 'local' ? copy.local.replace('{path}', p.path)
    : copy.otherPackage;
  const devText = (t: string) => `${t} ${copy.dev}`;
  const packagesOf = (r: RepoItems) => [...r.packages.map(packageText), ...r.devPackages.map((p) => devText(packageText(p)))];
  const mcpOf = (r: RepoItems) => [...r.mcp.map((m) => m || copy.unnamedMcp), ...r.devMcp.map((m) => devText(m || copy.unnamedMcp))];
</script>

<section class="review" {id} role="region" aria-labelledby="{id}-title" tabindex="-1">
  <h2 class="review-title" id="{id}-title">{copy.title}</h2>
  <p class="review-intro">{copy.intro}</p>

  {#if opened && errors > 0}
    <p class="review-draft">
      <strong>{plural(errors, copy.draft)}</strong>
      <span>{copy.draftHelp}</span>
    </p>
  {/if}

  <p class="review-counts">
    {plural(review.repos, copy.repos)} · {plural(review.packages, copy.packages)} · {plural(review.mcp, copy.mcp)}
  </p>
  <p class="review-targets">
    <span class="review-key">{copy.targets}</span>
    {review.targets.length ? review.targets.join(', ') : copy.noTargets}
  </p>
  <p class="review-errors" class:review-errors--bad={errors > 0}>
    {#if errors > 0}<strong>{plural(errors, copy.errors)}.</strong> {copy.errorsHelp}{:else}{copy.noErrors}{/if}
  </p>

  {#if groups.length}
    <h3 class="review-sub">{copy.flagsTitle}</h3>
    <ul class="flags">
      {#each groups as g (g.kind)}
        <li class="flag flag--{g.kind}">
          <p class="flag-head">
            <strong>{flags[g.kind].title}</strong>
            <span class="flag-count">{g.items.length}</span>
          </p>
          <p class="flag-text">{flags[g.kind].text}</p>
          <ul class="flag-items">
            {#each g.items as f, i (i)}
              <li>{f.label}{#if repoNames.length > 1}{' · '}<span class="flag-repo">{repoLabel(f.repo)}</span>{/if}</li>
            {/each}
          </ul>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="review-clear">{copy.noFlags}</p>
  {/if}

  <!-- after the flags: risks first, then the full inventory -->
  <h3 class="review-sub review-sub--plain">{copy.insideTitle}</h3>
  <ul class="inventory">
    {#each review.items as r, i (i)}
      <li class="inventory-repo">
        <p class="inventory-name">
          <strong>{r.name || String(i + 1)}</strong>
          <code>{r.path}</code>
        </p>
        <p class="inventory-line">
          <span class="review-key">{copy.packagesLabel}</span>
          {#if packagesOf(r).length}
            <span class="inventory-list">{packagesOf(r).join(', ')}</span>
          {:else}{copy.none}{/if}
        </p>
        <p class="inventory-line">
          <span class="review-key">{copy.mcpLabel}</span>
          {#if mcpOf(r).length}
            <span class="inventory-list">{mcpOf(r).join(', ')}</span>
          {:else}{copy.none}{/if}
        </p>
      </li>
    {/each}
  </ul>
</section>
