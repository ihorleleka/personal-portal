---
id: forge
kind: reference
scope: project-specific
status: active
last_verified: 2026-12-13
applies_to:
  - forge
---

# Forge (/forge/), built with Agent Bundler

## Use this when

You change the Forge page (route `/forge/`, h1 "Forge"), its shared core, the
install command, share links, downloads, the guide, the YAML editor, or
anything that loads on `/forge/`.

## Summary

The Forge is an in-browser composer of Microsoft APM `apm.yml` agent setups
across several repositories. It presents Agent Bundler (open-source npm CLI
`@ihorleleka/agent-bundler`, source in the `agent-bundler/` submodule) as the
product: the page makes links and copy-paste CLI commands, and the CLI writes
each `apm.yml` and runs APM (the engine). The page does not teach a manual APM
install. Fully static, no network.

## Key facts

- Source of truth: one YAML `Document` per repository. The form is a
  projection that edits that document (comments and unknown keys survive); the
  YAML view edits the selected repository's text. A bundle is those documents
  plus a name.
- Stack: a Svelte 5 island on `/forge/` only, never the home page. Pure logic
  lives in the `agent-bundler/` git submodule (`src/core/`, imported as
  `@agent-bundler/core`; framework-free, erasable TypeScript, tested by
  `node --test` through relative paths; the same package ships the CLI); browser glue in
  `src/scripts/forge/`; copy in `src/data/forge.ts`. Controls are disabled
  until the island mounts so the no-JS page does not look usable.
- Share link: `/forge/#b=1.<base64url(deflate-raw(bundle yaml))>`. An unknown
  version is an error, never a guess. Warn above 8,000 characters
  (`LINK_WARN_CHARS`). After a link is opened or shared, `#b=` is cleared with
  `history.replaceState` so reloads keep the edited draft. Decoding stops once
  the inflated text passes 1 MB (`LINK_MAX_BYTES`) and reports "too large".
- Repository paths: relative child paths only (`.` or `seg/seg`); no absolute,
  no `..`, no empty segment, no backslash. A repo path must not equal or pass
  through a file the zip writes (`.agentbundle.yaml`, another repo's
  `apm.yml`), compared case-insensitively; the zip rejects duplicate entries.
- Action order (decision 2026-12-13): "Copy install command" is the primary
  button, then "Copy share link" and QR, then "Download .agentbundle.yaml",
  then the quieter "Plain APM files" group (`apm.yml` of the selected repo and
  the `.zip`) for people who use APM directly.
- Errors disable the `apm.yml` and zip downloads, never the install command,
  the share link or the `.agentbundle.yaml` download (a sharing artifact, not
  an install file). The CLI validates with the same core and refuses an invalid
  bundle; the review's error help says so. Review flags only warn.
- Downloaded bundle file is named `<bundle-name>.agentbundle.yaml` (browsers
  may rename leading-dot files); inside the zip it stays `.agentbundle.yaml`.
- Install command: the button makes the share link from the current bundle
  and shows `npx @ihorleleka/agent-bundler@latest apply "<link>"` with the
  production base `https://ihorleleka.dev/forge/` (`cliCommand` in
  `src/scripts/forge/actions.ts`); the link is quoted because bash/zsh drop
  everything after `#`. A long command and a command made from the last parsed
  version (YAML errors) are warned about; a shown command is dropped when the
  bundle changes.
- Header: h1 "Forge" and a product strip linking the GitHub repo and the npm
  package (new-tab links, names "GitHub, … (opens in new tab)"). `forgeMeta`
  title "Forge — Agent Bundler, …" feeds `<title>` and `llms.txt`.
- Get started guide: Node 20.12+ and git (APM is fetched and checksum-verified
  by the CLI), `apply "<link>"`, `apply`/`check`/`diff` a bundle file, CI with
  `--yes --trust-all` plus a GitHub Actions snippet, `update`/`status`/
  `share --pin`. The OS selector only switches the Node install hint. Docs link
  is the CLI README; APM docs are a secondary "powered by APM" link. How-it-works
  cards must stay accurate to `agent-bundler/README.md` (trust: approval gate on
  unless `--trust-all`, link approvals dropped unless `--trust-all` or
  `--keep-approvals`; CI: `--yes` only skips the question).
- Clipboard writes fall back to selecting the text with a "press Ctrl/Cmd+C"
  message when the Clipboard API fails.
- Review flags (unreadable, runs a command, possible secret, insecure source,
  local folder, unpinned, pre-approved executables) are computed from the raw YAML of both `dependencies` and
  `devDependencies` with aliases and merge keys resolved (re-parsed with
  `merge: true`, because APM's YAML 1.1 loader honours `<<`, then
  `toJS({ maxAliasCount: 100 })`), not the form view, so no entry shape, block,
  anchor or merge can hide a command or secret. A manifest that cannot be resolved (alias bomb) gets an "unreadable"
  flag. URLs with credentials in them count as possible secrets. Content from a
  link is untrusted and rendered as text only.
- CSP: CodeMirror mounts inside a shadow root (adoptedStyleSheets, because
  `<style>` is blocked) and its lint theme sets `backgroundImage: none` (the
  default uses `data:` images, blocked by `img-src 'self'`). No CSP directive
  was added; Astro hashes the island bootstrap script.
- Budget: `/forge/` JavaScript (inline plus `dist/_astro/*.js` not used by the
  home page) stays at or under 250 KB gzip; CodeMirror loads lazily. The home
  page budget is unchanged.
- The APM manifest JSON schema 0.1.48 is vendored in `tests/fixtures`; targets
  and shapes follow it.
- URL form is `/forge/` everywhere (canonical of the directory build). Both
  teleport pads (Lab and exit) link there; the Lab pad must stay inside the
  camera-0 view.

## Evidence

- `agent-bundler/src/core/link.ts`
- `agent-bundler/src/core/yaml-io.ts`
- `agent-bundler/src/core/review.ts`
- `src/components/forge/Actions.svelte`
- `src/scripts/forge/editor.ts`
- `tests/forge-page.test.mjs`
- A generated two-repo bundle passed `apm install --dry-run` with APM 0.39.4
  (2026-12-10).

## Retrieval hints

forge, agent bundler, cli command, npx apply, install command, plain apm files, get started guide, apm.yml, share link, #b=, agentbundle, composer, svelte island, codemirror csp, teleport pad
