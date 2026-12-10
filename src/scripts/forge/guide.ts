// Get started: one OS at a time (remembered), and copy buttons. Without this
// script every OS variant stays visible and labelled and there are no buttons.
import { loadOs, saveOs, type Os } from './storage';
import { forge } from '../../data/forge';

function detectOs(): Os {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const p = (nav.userAgentData?.platform ?? navigator.platform ?? '').toLowerCase();
  if (p.includes('win')) return 'windows';
  if (p.includes('mac') || p.includes('iphone') || p.includes('ipad')) return 'mac';
  return 'linux';
}

function selectText(el: Element): void {
  const sel = getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  sel.removeAllRanges();
  sel.addRange(range);
}

export function initGuide(root: ParentNode = document): void {
  const guide = root.querySelector<HTMLElement>('[data-guide]');
  if (!guide) return;
  const g = forge.getStarted;
  const status = guide.querySelector<HTMLElement>('[data-status]');
  const switchEl = guide.querySelector<HTMLElement>('[data-os-switch]');
  const radios = [...guide.querySelectorAll<HTMLInputElement>('input[name="guide-os"]')];
  const blocks = [...guide.querySelectorAll<HTMLElement>('.cmd-block')];
  const variants = [...guide.querySelectorAll<HTMLElement>('.os-variant')];

  const apply = (os: Os): void => {
    for (const v of variants) v.hidden = v.dataset.os !== os;
    for (const r of radios) r.checked = r.value === os;
    // a block with only other systems' commands would leave its lead orphaned
    for (const b of blocks) b.hidden = b.querySelector('.os-variant') !== null && b.querySelector('.os-variant:not([hidden])') === null;
  };

  if (switchEl) {
    guide.classList.add('guide--js');
    switchEl.hidden = false;
    apply(loadOs() ?? detectOs());
    for (const r of radios) {
      r.addEventListener('change', () => {
        if (!r.checked) return;
        apply(r.value as Os);
        saveOs(r.value as Os);
      });
    }
  }

  let timer: number | undefined;
  const say = (msg: string): void => {
    if (status) status.textContent = msg;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => status && (status.textContent = ''), 4000);
  };

  for (const btn of guide.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    const code = btn.parentElement?.querySelector('code');
    if (!code) continue;
    btn.hidden = false;
    btn.setAttribute('aria-label', g.copyLabel);
    btn.addEventListener('click', async () => {
      const text = code.textContent ?? '';
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = g.copied;
        window.setTimeout(() => (btn.textContent = g.copy), 1500);
        say(g.copied);
      } catch {
        selectText(code);
        say(g.copyFallback);
      }
    });
  }
}
