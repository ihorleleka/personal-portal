<script lang="ts">
  // Island root of the HTTP Load Testing page: a four-step wizard that ends in a ready command.
  // All rules live in the CLI's core (via scripts/forge/loadtest.ts); this file only shows state.
  // Text is never rendered as HTML. Nothing here sends a request anywhere.
  import { onMount, tick } from 'svelte';
  import type { LoadTestingCopy } from '../../data/forge.ts';
  import {
    SCENARIOS, advancedSpecs, build, checkStep, copyText, decodeState, defaultsFor, encodeState, initialState, recognisedPages,
  } from '../../scripts/forge/loadtest.ts';
  import type { Ask, Scenario, WizardState } from '../../scripts/forge/loadtest.ts';

  interface Props { copy: LoadTestingCopy }
  let { copy }: Props = $props();

  const SPARK = '▁▂▃▄▅▆▇█';
  const advanced = advancedSpecs();

  let s: WizardState = $state(initialState());
  let mounted = $state(false);
  let error: { field: string; message: string } | null = $state(null);
  let status = $state('');
  let statusTimer: ReturnType<typeof setTimeout> | undefined;
  let linkProblem = $state('');
  let heading: HTMLHeadingElement | undefined = $state();
  let pre: HTMLElement | undefined = $state();

  const built = $derived(build(s));
  const rec = $derived(recognisedPages(s.pages));
  const sc = $derived(SCENARIOS[s.scenario]);
  const spark = $derived(built.ok ? built.timeline.map((v) => SPARK[Math.min(7, Math.floor(v * 7.999))]).join('') : '');
  const osInfo = $derived(copy.oses.find((o) => o.id === s.os) ?? copy.oses[0]!);

  const stepTitles = [copy.q1, copy.q2, copy.q3, copy.q4];

  function say(msg: string): void {
    status = '';
    clearTimeout(statusTimer);
    // a tick later, so a repeated message is announced again
    setTimeout(() => (status = msg), 20);
    statusTimer = setTimeout(() => (status = ''), 5000);
  }

  async function go(step: 1 | 2 | 3 | 4): Promise<void> {
    s.step = step;
    error = null;
    await tick();
    heading?.focus();
    heading?.scrollIntoView({ block: 'start' });
  }

  function next(): void {
    if (s.step === 4) return;
    const r = checkStep(s, s.step as 1 | 2 | 3);
    if (!r.ok) {
      error = { field: r.field, message: r.message };
      return;
    }
    void go((s.step + 1) as 2 | 3 | 4);
  }

  function pick(id: Scenario): void {
    if (s.scenario === id) return;
    const keep = { sloMs: s.answers.sloMs, sloErrors: s.answers.sloErrors };
    s.scenario = id;
    s.answers = { ...defaultsFor(id), ...Object.fromEntries(Object.entries(keep).filter(([, v]) => v !== undefined)) } as Record<string, string>;
    s.skipYes = false;
    error = null;
  }

  function cardKey(e: KeyboardEvent, i: number): void {
    const ids = copy.scenarios.map((c) => c.id as Scenario);
    let to = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (i + 1) % ids.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (i + ids.length - 1) % ids.length;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = ids.length - 1;
    else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      pick(ids[i]!);
      return;
    }
    if (to < 0) return;
    e.preventDefault();
    pick(ids[to]!);
    (e.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="radio"]')[to]?.focus();
  }

  function setOs(id: string): void {
    s.os = id as WizardState['os'];
    s.shell = id === 'windows' ? 'powershell' : 'bash';
  }

  function guessOs(): WizardState['os'] {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    const p = (nav.userAgentData?.platform ?? navigator.platform ?? '').toLowerCase();
    if (p.includes('win')) return 'windows';
    if (p.includes('mac') || p.includes('iphone') || p.includes('ipad')) return 'mac';
    return 'linux';
  }

  function askLabel(a: Ask): { label: string; hint: string } {
    return a === 'users' && s.scenario === 'surge' ? copy.asks.usersSurge : copy.asks[a];
  }

  function msReadout(raw: string): string {
    const t = raw.trim();
    if (!/^[1-9]\d{0,8}$/.test(t)) return '';
    const ms = Number(t);
    return copy.sloMsReadout.replace('{t}', ms < 1000 ? `${ms} ms` : `${+(ms / 1000).toFixed(2)} ${ms === 1000 ? 'second' : 'seconds'}`);
  }

  function selectText(el: Element | undefined): void {
    const sel = getSelection();
    if (!el || !sel) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  async function copyCommand(): Promise<void> {
    if (!built.ok) return;
    if (await copyText(built.command)) say(copy.copied);
    else {
      selectText(pre);
      say(copy.copyFallback);
    }
  }

  async function copyLink(): Promise<void> {
    try {
      const url = `${location.origin}${location.pathname}#${await encodeState(s)}`;
      if (await copyText(url)) say(copy.linkCopied);
      else {
        selectText(pre);
        say(copy.copyFallback);
      }
    } catch {
      say(copy.shareFailed);
    }
  }

  function reset(): void {
    const keep = { shell: s.shell, os: s.os };
    Object.assign(s, initialState(), keep);
    error = null;
    void go(1);
  }

  const errFor = (field: string): string => (error?.field === field ? error.message : '');
  const clear = (): void => {
    error = null;
  };

  let mirrorTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    if (!mounted) return;
    const snapshot = $state.snapshot(s) as WizardState;
    clearTimeout(mirrorTimer);
    mirrorTimer = setTimeout(async () => {
      try {
        history.replaceState(null, '', `#${await encodeState(snapshot)}`);
      } catch {
        // no CompressionStream: the page still works, only the address bar stays plain
      }
    }, 300);
  });

  onMount(() => {
    (async () => {
      const r = await decodeState(location.hash);
      if (r.ok) Object.assign(s, r.state);
      else {
        s.os = guessOs();
        s.shell = s.os === 'windows' ? 'powershell' : 'bash';
        if (r.error !== 'none') linkProblem = copy.linkBanner[r.error];
      }
      mounted = true;
    })();
    return () => {
      clearTimeout(mirrorTimer);
      clearTimeout(statusTimer);
    };
  });
</script>

<!-- Disabled until hydrated: without JavaScript the server-rendered form must not look usable. -->
<fieldset class="wizard" disabled={!mounted} aria-busy={!mounted}>
  <legend class="visually-hidden">{copy.label}</legend>

  {#if linkProblem}
    <p class="lt-banner" role="status">{linkProblem}</p>
  {/if}

  <ol class="lt-stepper" aria-label={copy.stepperLabel}>
    {#each copy.steps as st, i (st.id)}
      {@const n = i + 1}
      <li class="lt-step" class:lt-step--now={s.step === n} class:lt-step--done={s.step > n} aria-current={s.step === n ? 'step' : undefined}>
        {#if s.step > n}
          <button type="button" class="lt-step-btn" onclick={() => go(n as 1 | 2 | 3)}><span class="lt-dot" aria-hidden="true"></span>{n} {st.title}</button>
        {:else}
          <span class="lt-step-btn"><span class="lt-dot" aria-hidden="true"></span>{n} {st.title}</span>
        {/if}
      </li>
    {/each}
  </ol>

  <div class="lt-body">
    <p class="lt-count">{copy.stepOf.replace('{n}', String(s.step))}</p>
    <h2 class="lt-q" tabindex="-1" bind:this={heading}>{stepTitles[s.step - 1]}</h2>

    {#if s.step === 1}
      <p class="lt-hint">{copy.q1Hint}</p>
      <div class="lt-cards" role="radiogroup" aria-label={copy.q1}>
        {#each copy.scenarios as c, i (c.id)}
          <div
            class="lt-card"
            role="radio"
            aria-checked={s.scenario === c.id}
            tabindex={s.scenario === c.id ? 0 : -1}
            onclick={() => pick(c.id as Scenario)}
            onkeydown={(e) => cardKey(e, i)}
          >
            <i>{c.tag}</i><b>{c.title}</b><span>{c.text}</span>
          </div>
        {/each}
      </div>
    {/if}

    {#if s.step === 2}
      <p class="lt-hint">{copy.q2Hint}</p>
      <div class="lt-field">
        <span class="label" id="lt-mode">{copy.modeLabel}</span>
        <div class="segmented" role="radiogroup" aria-labelledby="lt-mode">
          <label class="seg"><input type="radio" name="lt-mode" value="list" bind:group={s.pagesMode} onchange={clear} /><span>{copy.modeList}</span></label>
          <label class="seg"><input type="radio" name="lt-mode" value="sitemap" bind:group={s.pagesMode} onchange={clear} /><span>{copy.modeSitemap}</span></label>
        </div>
      </div>
      <div class="lt-field">
        <label for="lt-pages">{s.pagesMode === 'sitemap' ? copy.sitemapLabel : copy.listLabel}</label>
        <textarea
          id="lt-pages"
          rows="4"
          bind:value={s.pages}
          oninput={clear}
          placeholder={s.pagesMode === 'sitemap' ? copy.placeholderSitemap : copy.placeholderList}
          autocomplete="off"
          spellcheck="false"
          aria-invalid={errFor('pages') !== ''}
          aria-describedby="lt-pages-hint lt-pages-live"
        ></textarea>
        <p class="lt-hint" id="lt-pages-hint">{s.pagesMode === 'sitemap' ? copy.sitemapHint : copy.listHint}</p>
        <p class="lt-live" id="lt-pages-live" aria-live="polite">
          {#if errFor('pages')}
            <span class="lt-err">{errFor('pages')}</span>
          {:else if s.pagesMode === 'list' && rec.good.length > 0}
            {rec.good.length === 1 ? copy.recognisedOne : copy.recognised.replace('{n}', String(rec.good.length))}
            {#if rec.bad.length > 0}<span class="lt-err"> {copy.notRecognised.replace('{x}', rec.bad[0]!.slice(0, 60))}</span>{/if}
          {/if}
        </p>
      </div>
      <div class="lt-field">
        <span class="label" id="lt-sample">{copy.sampleLabel}</span>
        <div class="segmented" role="radiogroup" aria-labelledby="lt-sample">
          <label class="seg"><input type="radio" name="lt-sample" value="all" bind:group={s.sample} onchange={clear} /><span>{copy.sampleAll}</span></label>
          <label class="seg"><input type="radio" name="lt-sample" value="random" bind:group={s.sample} onchange={clear} /><span>{copy.sampleRandom}</span></label>
        </div>
        {#if s.sample === 'random'}
          <label for="lt-count">{copy.sampleCount}</label>
          <input id="lt-count" type="text" inputmode="numeric" class="lt-num" bind:value={s.sampleCount} oninput={clear} aria-invalid={errFor('sampleCount') !== ''} aria-describedby="lt-count-err" />
          <p class="lt-hint">{copy.sampleHint}</p>
          <p class="lt-err" id="lt-count-err">{errFor('sampleCount')}</p>
        {/if}
      </div>
      <details class="lt-adv" open={s.include !== '' || s.exclude !== ''}>
        <summary>{copy.filtersTitle}</summary>
        <div class="lt-field">
          <label for="lt-include">{copy.includeLabel}</label>
          <textarea id="lt-include" rows="2" bind:value={s.include} oninput={clear} spellcheck="false" aria-invalid={errFor('include') !== ''} aria-describedby="lt-include-err"></textarea>
          <p class="lt-err" id="lt-include-err">{errFor('include')}</p>
          <label for="lt-exclude">{copy.excludeLabel}</label>
          <textarea id="lt-exclude" rows="2" bind:value={s.exclude} oninput={clear} spellcheck="false" aria-invalid={errFor('exclude') !== ''} aria-describedby="lt-exclude-err"></textarea>
          <p class="lt-err" id="lt-exclude-err">{errFor('exclude')}</p>
          <p class="lt-hint">{copy.filterHint}</p>
        </div>
      </details>
    {/if}

    {#if s.step === 3}
      <p class="lt-hint">{copy.q3Hint}</p>
      {#each sc.asks as a (a)}
        {@const t = askLabel(a)}
        <div class="lt-field">
          <label for={`lt-ask-${a}`}>{t.label}</label>
          <input
            id={`lt-ask-${a}`}
            type="text"
            inputmode={a === 'users' || a === 'rise' || a === 'maxUsers' || a === 'stepUsers' ? 'numeric' : 'text'}
            class="lt-num"
            bind:value={s.answers[a]}
            oninput={clear}
            autocomplete="off"
            aria-invalid={errFor(a) !== ''}
            aria-describedby={`lt-ask-${a}-hint lt-ask-${a}-err`}
          />
          <p class="lt-hint" id={`lt-ask-${a}-hint`}>{t.hint}</p>
          <p class="lt-err" id={`lt-ask-${a}-err`}>{errFor(a)}</p>
        </div>
      {/each}

      <div class="lt-field">
        <span class="label">{copy.sloTitle}</span>
        <label for="lt-slo-ms">{copy.sloMsLabel}</label>
        <input id="lt-slo-ms" type="text" inputmode="numeric" class="lt-num" bind:value={s.answers.sloMs} oninput={clear} autocomplete="off" aria-invalid={errFor('sloMs') !== ''} aria-describedby="lt-slo-ms-read lt-slo-ms-err" />
        <p class="lt-hint" id="lt-slo-ms-read" aria-live="polite">{msReadout(s.answers.sloMs ?? '')}</p>
        <div class="lt-chips" role="group" aria-label={copy.sloQuick}>
          <span class="lt-hint">{copy.sloQuick}</span>
          {#each copy.sloChips as chip (chip.ms)}
            <button type="button" class="lt-chip" aria-pressed={s.answers.sloMs === chip.ms} onclick={() => { s.answers.sloMs = chip.ms; clear(); }}>{chip.label}</button>
          {/each}
        </div>
        <p class="lt-hint">{copy.sloMsHint}</p>
        <p class="lt-err" id="lt-slo-ms-err">{errFor('sloMs')}</p>
        <label for="lt-slo-err">{copy.sloErrorsLabel}</label>
        <input id="lt-slo-err" type="text" inputmode="decimal" class="lt-num" bind:value={s.answers.sloErrors} oninput={clear} autocomplete="off" aria-invalid={errFor('sloErrors') !== ''} aria-describedby="lt-slo-err-err" />
        <p class="lt-err" id="lt-slo-err-err">{errFor('sloErrors')}</p>
      </div>

      <div class="lt-review">
        <h3>{copy.previewTitle}</h3>
        {#if built.ok}
          <div class="lt-spark" role="img" aria-label={copy.previewChart}>{spark}</div>
          <p class="lt-hint">{built.sentence}</p>
        {/if}
      </div>

      <details class="lt-adv">
        <summary>{copy.advancedTitle}</summary>
        <p class="lt-hint">{copy.advancedHint}</p>
        {#each advanced as spec (spec.key)}
          <div class="lt-field lt-field--adv">
            {#if spec.kind === 'flag'}
              <label class="lt-check"><input type="checkbox" bind:checked={s.advancedFlags[spec.key]} onchange={clear} /><span>{spec.help} <code>--{spec.key}</code></span></label>
            {:else if spec.repeatable}
              <label for={`lt-adv-${spec.key}`}>{spec.help} <code>--{spec.key}</code></label>
              <textarea id={`lt-adv-${spec.key}`} rows="2" bind:value={s.advanced[spec.key]} oninput={clear} spellcheck="false"></textarea>
            {:else}
              <label for={`lt-adv-${spec.key}`}>{spec.help} <code>--{spec.key}</code></label>
              <input id={`lt-adv-${spec.key}`} type="text" bind:value={s.advanced[spec.key]} oninput={clear} placeholder={spec.defaultText} autocomplete="off" aria-invalid={errFor(spec.key) !== ''} aria-describedby={`lt-adv-${spec.key}-err`} />
              <p class="lt-err" id={`lt-adv-${spec.key}-err`}>{errFor(spec.key)}</p>
            {/if}
          </div>
        {/each}
        <div class="lt-field lt-field--adv">
          <label for="lt-headers">{copy.headersLabel}</label>
          <textarea id="lt-headers" rows="2" bind:value={s.headers} oninput={clear} spellcheck="false"></textarea>
        </div>
        <div class="lt-field lt-field--adv">
          <label for="lt-stages">{copy.stagesLabel}</label>
          <textarea id="lt-stages" rows="2" bind:value={s.stages} oninput={clear} spellcheck="false" aria-invalid={errFor('stages') !== ''} aria-describedby="lt-stages-hint lt-stages-err"></textarea>
          <p class="lt-hint" id="lt-stages-hint">{copy.stagesHint}</p>
          <p class="lt-err" id="lt-stages-err">{errFor('stages')}</p>
        </div>
      </details>
    {/if}

    {#if s.step === 4}
      {#if !built.ok}
        <p class="lt-err" role="alert">{built.message}</p>
        <button type="button" class="act" onclick={() => go(built.step === 4 ? 3 : built.step)}>{copy.back}</button>
      {:else}
        <div class="lt-cols">
          <div>
            <div class="lt-review">
              <h3>{copy.reviewTitle}</h3>
              <p>{built.sentence} {copy.reviewAfter}</p>
            </div>
            <p class="lt-cap" id="lt-reports">{copy.reportsTitle}</p>
            <div role="group" aria-labelledby="lt-reports">
              <label class="lt-check"><input type="checkbox" checked disabled /><span>{copy.reportsConsole}</span></label>
              <label class="lt-check"><input type="checkbox" bind:checked={s.reports.html} /><span>{copy.reportHtml}</span></label>
              <label class="lt-check"><input type="checkbox" bind:checked={s.reports.md} /><span>{copy.reportMd}</span></label>
              <label class="lt-check"><input type="checkbox" bind:checked={s.reports.json} /><span>{copy.reportJson}</span></label>
            </div>
            <p class="lt-warn">⚠ {copy.permission}</p>
            {#if built.heavy}
              <p class="lt-warn" role="note">{copy.heavyWarning}</p>
              <label class="lt-check"><input type="checkbox" bind:checked={s.skipYes} /><span>{copy.skipYes}</span></label>
              <p class="lt-hint">{copy.skipYesHint}</p>
            {/if}
          </div>
          <div>
            <p class="lt-cap">{copy.run1Title}</p>
            <p class="lt-hint">{copy.run1Text}</p>
            <p class="lt-cap">{copy.run2Title}</p>
            <div class="segmented" role="radiogroup" aria-label={copy.osLabel}>
              {#each copy.oses as o (o.id)}
                <label class="seg"><input type="radio" name="lt-os" value={o.id} checked={s.os === o.id} onchange={() => setOs(o.id)} /><span>{o.label}</span></label>
              {/each}
            </div>
            <p class="lt-hint">{osInfo.how}</p>
            <p class="lt-cap">{copy.run3Title}</p>
            <div class="lt-cmd"><pre tabindex="0" role="group" aria-label={copy.commandLabel} bind:this={pre}><code>{built.command}</code></pre></div>
            <label class="lt-check"><input type="checkbox" bind:checked={s.autoInstall} /><span>{copy.autoInstall}</span></label>
            <p class="lt-hint">{copy.autoInstallHint}</p>
            <div class="lt-field">
              <label for="lt-shell">{copy.shellLabel}</label>
              <select id="lt-shell" bind:value={s.shell}>
                {#each copy.shells as sh (sh.id)}<option value={sh.id}>{sh.label}</option>{/each}
              </select>
            </div>
            <div class="lt-actions">
              <button type="button" class="act act--primary" onclick={copyCommand}>{copy.copyCommand}</button>
              <button type="button" class="act" onclick={copyLink}>{copy.copyLink}</button>
            </div>
            <p class="actions-status" role="status" aria-live="polite">{status}</p>
          </div>
        </div>
      {/if}
    {/if}

    {#if error?.field === 'advanced'}
      <p class="lt-err">{error.message}</p>
    {/if}
    <p class="lt-summary" role="status" aria-live="polite">{error ? `${copy.problemsTitle} ${error.message}` : ''}</p>
  </div>

  <div class="lt-foot">
    {#if s.step > 1}<button type="button" class="act" onclick={() => go((s.step - 1) as 1 | 2 | 3)}>{copy.back}</button>{:else}<span></span>{/if}
    {#if s.step < 4}
      <button type="button" class="act act--primary" onclick={next}>{copy.next}</button>
    {:else}
      <button type="button" class="act" onclick={reset}>{copy.startOver}</button>
    {/if}
  </div>
</fieldset>
