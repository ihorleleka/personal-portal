/**
 * Astro's CSP hashes the scripts it bundles but not `is:inline` ones. Render
 * an inline script with `<script is:inline set:html={code} />` and register
 * its hash here, so the page's CSP <meta> allows exactly that code.
 */
export async function inlineScript(
  astro: { csp?: { insertScriptHash(hash: `sha256-${string}`): void } },
  code: string,
): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  const b64 = btoa(String.fromCharCode(...new Uint8Array(digest)));
  astro.csp?.insertScriptHash(`sha256-${b64}`);
  return code;
}
