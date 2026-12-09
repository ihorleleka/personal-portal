/**
 * Types the boot line in the Lab HUD. The typing is visual only: screen
 * readers get the full sentence at once from a visually hidden copy.
 */
export function typeBootLine(): void {
  const line = document.querySelector<HTMLElement>('[data-boot]');
  if (!line || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.documentElement.classList.contains('motion-off')) return;
  const text = line.textContent ?? '';
  const spoken = document.createElement('span');
  spoken.className = 'visually-hidden';
  spoken.textContent = text;
  const shown = document.createElement('span');
  const rest = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  rest.textContent = text;
  rest.style.visibility = 'hidden';
  rest.setAttribute('aria-hidden', 'true');
  line.textContent = '';
  line.append(spoken, shown, rest);
  let i = 0;
  const tick = () => {
    i += 1;
    shown.textContent = text.slice(0, i);
    rest.textContent = text.slice(i);
    if (i < text.length) window.setTimeout(tick, 28);
    else rest.remove();
  };
  window.setTimeout(tick, 250);
}
