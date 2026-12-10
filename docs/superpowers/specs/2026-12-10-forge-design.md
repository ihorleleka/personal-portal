# The Forge: design

Status: draft for Ihor's approval (2026-12-10). Size: a project. Adds a second
page to the portal; everything in `2026-12-08-personal-portal-design.md` and
`2026-12-08-side-scroller-world-design.md` still holds unless this document
says otherwise.

## Intent and why

The Forge is a visual composer for portable, reproducible agent setups, built
on Microsoft APM (Agent Package Manager). APM resolves, locks and installs
agent packages (skills, agents, prompts, MCP servers) for coding harnesses
such as Claude Code, Codex, Cursor and Copilot. The Forge does not replace
it: APM's `apm.yml` and `apm.lock.yaml` stay the authoritative formats. The
Forge adds what APM lacks: composing a setup visually, across one or more
repositories, and sharing it as a link.

Ihor wants it for two reasons:

1. **Draw people to the portal.** Developers compose their agent setups,
   share them by link, open each other's, tweak and download them.
2. **Use it at work.** Teams share setups the same way; later, CI agents pull
   a bundle automatically (out of scope now, see Later).

So the files it produces must really install. It is a static app, not a demo.

## Decisions made with Ihor

- **A dedicated space, not a world location.** The Forge is its own page,
  reached by "teleporting" from the main journey. Name: **The Forge**, at
  `/forge`.
- **Long, self-contained share links first.** The whole setup travels in the
  URL fragment. Short links come later and must slot in without redesign.
- **Form and YAML text, kept in sync both ways, from day one.**
- **Output is plain `apm.yml`** that the real APM CLI installs today. Ihor's
  own CLI (.NET, a git submodule later) and a desktop app are out of scope.
- **A large "how to use it" section** with copy-paste setup for macOS, Linux
  and Windows. It evolves as the CLI arrives.
- **Look:** still the neon 16-bit world, but with modern, polished controls
  (segmented switches, pill toggles, copy buttons, a real code editor). It
  must look as good as current Microsoft or Anthropic developer pages.
- **Dependencies stay few.** Anything is allowed on this page if needed
  (even WebAssembly), but no dependency without a reason.
- **The composer is a Svelte 5 island** (decided 2026-12-10, after the plan
  was written): Svelte only on `/forge/`, never on the home page. Pure
  logic stays framework-free TypeScript; the guide stays static Astro.
- **CSP stays strict.** Change it as the page needs, but allow only what the
  page actually uses.

## Goals

- Compose a bundle of one or more repositories; each repository gets its own
  `apm.yml` (targets, APM package dependencies, MCP servers).
- Edit in a form or as YAML; each view updates from the other.
- Share: copy a link that reopens the exact bundle, including YAML comments.
- Install: download `apm.yml` (one repo) or a `.zip` (all repos plus the
  bundle file), and follow per-OS instructions to install with APM.
- Opening someone else's link shows clearly what the setup would install,
  especially anything that runs code (stdio MCP servers) or looks like a
  literal secret.
- Works on phones (stacked layout), with keyboard only, and with screen
  readers.

## Non-goals (this iteration)

- No server, Worker, database, or short links.
- No network requests from the page: no package search, no registry lookups,
  no fetching repos to check they exist.
- No bundle lockfile, no dependency resolution in the browser. APM resolves
  and writes `apm.lock.yaml` on the user's machine.
- No .NET CLI, no `agentcompose`-style commands shown as if they exist, no
  desktop app, no custom URI protocol.
- No accounts, no gallery of other people's setups.

## Anti-goals (failure even if it works)

- A link or download that produces an `apm.yml` APM rejects.
- A shared link that hides an executable MCP server or a literal secret from
  the person opening it.
- Any user data leaving the browser (the fragment is never sent to a server;
  keep it that way).
- Breaking the home page's budget, CSP or modes to make the Forge work.
- Copy or UI that promises features that do not exist ("coming soon").

## Constraints (from the project)

- Static Astro site on Cloudflare Workers static assets, no Worker code
  (`wiki/operations/deploy.md`).
- Strict CSP via Astro `security.csp`, per-page `<meta>` with hashes; inline
  scripts go through `inlineScript()` (`src/csp.ts`).
- Self-hosted fonts (Press Start 2P, JetBrains Mono), tokens in
  `src/styles/tokens.css`, AA contrast, reduced motion respected,
  "Pause motion" honoured.
- Content rules (`wiki/rules/content-and-privacy.md`): no contact details,
  employer names, analytics, third-party requests, placeholder features.
- Home page stays under its 120 KB gzip budget; nothing Forge-specific may
  load on it.
- Node 24; tests are `node:test` against `dist/`.

## Approaches considered

| Approach | Trade-off |
| --- | --- |
| A. Form-first, YAML preview only | Zero dependencies, always valid; can't paste an existing `apm.yml`. |
| B. Text-first editor + JSON Schema | Fast for power users; YAML parser plus Ajv in the browser; unfriendly for newcomers from a link. |
| **C. Form and text, two-way sync (chosen)** | Most reach; the sync is the risky part; needs a YAML library and an editor. |

Ihor picked C. For short links: self-contained fragment links now (chosen),
a Cloudflare Worker + KV later when CI needs fetchable URLs, gists rejected
(third-party requests).

Editor: **CodeMirror 6, not Monaco.** Monaco adds `<style>` elements at
runtime (needs `style-src 'unsafe-inline'`), weighs 2-3 MB, needs workers
and is poor on phones. CodeMirror 6 applies styles through constructable
stylesheets (`adoptedStyleSheets`), which a hash-based CSP does not block,
and has YAML highlighting, lint markers and completion at roughly 150 KB.
**This must be proven by a spike first** (see Build order).

## The design

### Getting there

- The Lab gets a glowing teleport pad drawn in code (its own layer, per the
  pixel-art layer rule). It is a real link to `/forge`, focusable, with a
  visible label. In world mode, activating it plays a short beam effect
  (skipped under reduced motion or paused motion) then navigates. In
  postcard mode it is a plain link in the Lab scene.
- The nav gains "Forge" (`/forge`). The `nav` type in `site.ts` widens from
  `/#…` to also allow `/forge`.
- The Forge header has "Teleport back" to `/#hero`.
- `/forge` is added to the sitemap and `llms.txt`.

### Page layout

```
┌─ THE FORGE ─────────────────────── [⟲ teleport back] ─┐
│ pixel header: anvil, sparks, Lab skyline              │
├────────────────────────────┬───────────────────────────┤
│ Repos [backend][frontend][+]│ [ Form | YAML ]  ● synced │
│ Targets  (●Claude)(●Codex)  │ name: backend             │
│ Packages  owner/repo  ref ✕ │ targets: [claude, codex]  │
│ MCP       name  transport ✕ │ dependencies: …           │
├────────────────────────────┴───────────────────────────┤
│ Review: 2 repos · 5 packages · 1 MCP server runs a cmd │
│ [Copy share link] [Download apm.yml] [Download .zip]   │
├────────────────────────────────────────────────────────┤
│ GET STARTED   ( macOS | Linux | Windows )              │
│ HOW IT WORKS  (bundles, apm.yml, lockfile, CI, FAQ)    │
└────────────────────────────────────────────────────────┘
```

Wide screens: form left, YAML right. Phones: stacked, form first, YAML
behind the Form | YAML switch. The scroll camera and party are not used on
this page; ambient pixel details at the edges only.

### Data model

- **AgentBundle** (`.agentbundle.yaml`), the Forge's own small format:

  ```yaml
  schemaVersion: 1
  name: enterprise-project
  repositories:
    - name: backend
      path: ./backend
      apm:            # an apm.yml document, verbatim
        name: backend
        version: 1.0.0
        targets: [claude, codex]
        dependencies:
          apm:
            - acme/dotnet-agents#v2.1.0
  ```

  A single-repo bundle is the default (`path: .`). Only `schemaVersion`,
  `name`, `repositories[].name|path|apm` are defined; unknown keys are kept.
- **Source of truth is one YAML document per repository** (the `yaml`
  library's `Document`, which keeps comments and key order), each holding
  that repo's `apm.yml`. The bundle itself is `name` plus a list of
  `{ name, path, doc }`. The form is a projection: form edits write into
  the selected repo's document with `setIn`/`deleteIn`; text edits re-parse
  it. So comments and keys the form does not know survive both ways.
- **The YAML view edits the selected repo's `apm.yml`**, never the whole
  bundle. Pasting an existing `apm.yml` therefore just works (it replaces
  that repo's document). Bundle name and repo names/paths are edited in the
  form only (repo tabs). The `.agentbundle.yaml` is assembled from the
  per-repo documents when sharing or downloading (embedding each document's
  node keeps its comments) and split back into per-repo documents when a
  link or bundle file is opened. A read-only "Bundle" preview shows the
  assembled file.
- **Paths:** `repositories[].path` is relative to the bundle root, the
  folder that contains the repos (side by side, or a monorepo). Only
  relative child paths are allowed: no absolute paths, no `..`, no empty
  segments, `/` separators; `.` means the bundle root itself (single repo).
  The zip writer rejects anything else (no zip-slip).
- **Form coverage of `apm.yml`** (APM manifest schema 0.1.48, APM v0.40):
  `name`, `version` (semver), `description`, `targets` (list; values from
  the schema enum: `copilot`, `claude`, `cursor`, `opencode`, `codex`,
  `gemini`, `windsurf`, `kiro`, `antigravity`, `hermes`, `grok-build`,
  `grok-bot`, `agent-skills`; the common five shown first),
  `dependencies.apm` (string shorthand `owner/repo[/path][#ref]`, or object
  `git` + `path` / `ref` / `alias` / `skills`), `dependencies.mcp` (registry
  name string, or self-defined object `name`, `registry: false`,
  `transport`, `command`, `args`, `url`, `env`, `headers`). Everything else
  (`scripts`, `devDependencies`, `policy`, `x-*`…) is text-only and shown in
  the form as "N more keys, edit in YAML". Do not offer `pi` (docs disagree)
  or the deprecated singular `target`.
- **Validation** runs on the model, in our code: required `name`/`version`,
  semver, known targets, `target` + `targets` both present (APM parse
  error), dependency shapes (exactly one of `git` / `id`+`version` / `path`),
  self-defined MCP rules (`transport` required; `stdio` needs `command`;
  `http`/`sse`/`streamable-http` need `url`). Errors show as editor lint
  markers and inline form messages. Unparseable text freezes the form (with
  a banner) until the text parses again.
- **Errors gate downloads, not links.** Downloads are disabled while any
  repo has errors (a downloaded file must install). "Copy share link" stays
  available so people can share work in progress; a recipient sees a "draft
  with N errors" banner. Unknown top-level keys are kept: APM's schema
  allows them (`additionalProperties: true`, APM only warns), and `x-*`
  keys are the sanctioned extension point. Flagged review items (stdio
  servers, possible secrets, `http://`, unpinned refs) warn; they do not
  block.

### Sharing

- Link: `/forge#b=1.<payload>`, where payload is base64url of the bundle's
  YAML text compressed with the browser's `CompressionStream('deflate-raw')`.
  `1` is the payload format version; decoding unknown versions shows an
  error, never a guess.
- Short links later add a second form (for example `/forge/s/<code>`) that
  loads the same YAML text; nothing else changes.
- Links over about 8,000 characters show a warning and suggest the bundle
  file instead (some chat tools truncate long URLs).
- Opening a link loads the bundle into the editor (never auto-downloads) and
  shows the **review panel** first: repos, targets, packages with their
  refs, and flagged items: stdio MCP servers (they run a command on the
  user's machine), `http://` sources, unpinned refs, and `env`/`headers`
  values that are not `${VAR}` references (possible literal secrets).
- Composing never leaves the browser. A draft autosaves to `localStorage`
  (one slot) so a refresh loses nothing; opening a link asks before
  replacing an unsaved draft.

### Downloads

- One repo: `apm.yml`. Several: `<bundle-name>.zip` with
  `<path>/apm.yml` per repo plus `.agentbundle.yaml`. Also "Download
  .agentbundle.yaml" for large bundles.
- The zip is written by our own small store-only zip writer (CRC-32, no
  compression); no zip library.

### Get started and How it works

Copy lives in `src/data/forge.ts` (see calls). OS switch (macOS | Linux |
Windows), defaulting to the visitor's platform and remembered in
`localStorage`; every command block follows it and has a copy button.

1. **Prerequisites:** git. (Python 3.11+ only for the pip route; Node only
   for MCP servers launched with `npx`.)
2. **Install APM** (official commands, APM v0.40):
   macOS `brew install apm`; Linux/macOS without Homebrew
   `curl -sSL https://aka.ms/apm-unix | sh`; Windows
   `winget install --id Microsoft.APM --exact --source winget`, or
   `irm https://aka.ms/apm-windows | iex`, or `scoop install apm`.
   Verify with `apm --version`.
3. **Put the file in place:** one repo: save `apm.yml` in the repo root.
   Several: extract the zip in the folder that contains the repos (it
   mirrors each repo's `path`); each repo tab also offers its own
   `apm.yml` for repos that live elsewhere. Per-OS extract commands
   (`unzip`, `Expand-Archive`) are shown.
4. **Preview, then install:** `apm install --dry-run`, then `apm install`.
   Commit `apm.yml` and `apm.lock.yaml`.
5. **Teammates and CI:** `apm install --frozen` reproduces the lock exactly
   (on by default in CI when a lockfile exists).
6. **Updating:** `apm install --update`.

"How it works" explains bundle vs `apm.yml` vs lockfile, what targets mean,
MCP trust (self-defined servers from transitive packages need
`apm approve`), and links to APM's docs. It names the Forge's own CLI only
once it exists.

### Look

Neon 16-bit frame (Press Start 2P headings, pixel header art drawn in code
with the existing `Pix` canvas), modern controls inside: segmented switches,
pill toggles with `role="switch"`, 1 px neon borders, soft glow on focus,
JetBrains Mono for body and code. Visible focus rings, AA contrast, motion
off under reduced/paused motion. Editor theme built from `tokens.css`.

### Security and CSP

- Page-specific needs are expected to be: CodeMirror's constructable
  stylesheets (no CSP change), `blob:` downloads via `<a download>`, and
  the Clipboard API (no CSP change). The spike confirms the exact policy;
  add only directives the page provably needs, and only on `/forge` if Astro
  allows per-page directives (otherwise globally, minimal, documented).
- Decoded link content is treated as untrusted: rendered only as text,
  never as HTML.

### Performance

- Home page unaffected (test stays at 120 KB gzip).
- `/forge` budget: the form, review, sharing and guide are interactive
  without the editor; CodeMirror loads lazily when the YAML view is first
  shown (or idle on wide screens). Target ≤ 250 KB gzip for all `/forge`
  JavaScript, enforced by a test.

### Without JavaScript

The guide and "How it works" render fully, with a static example `apm.yml`.
The composer shows a short note that it needs JavaScript.

### Testing

- Unit tests (`node:test`, importing `src/forge/*.ts` with Node 24 type
  stripping): YAML round-trip keeps comments and unknown keys; form edits
  map to the right YAML; link encode/decode round-trip and version errors;
  zip output opens with a standard unzip; validation rules.
- Generated `apm.yml` fixtures validate against APM's published JSON Schema
  (`manifest-v0.1.48.schema.json`, vendored into `tests/fixtures/`) with Ajv
  as a dev dependency only.
- Build tests on `dist/forge/index.html`: CSP covers every inline script,
  no third-party URLs, budget, labels and landmarks present, content rules.
- Manual check once: install a downloaded bundle with the real `apm` CLI.

### Build order

1. **Spike (throwaway):** CodeMirror 6 + `yaml` on a bare `/forge` page
   under the current CSP. Confirm no CSP violations, measure size. If it
   fails, come back to Ihor before choosing another editor.
2. Model, validation, link codec, zip writer (with unit tests).
3. Form + YAML views and sync.
4. Review panel, downloads, sharing.
5. Get started / How it works.
6. Teleport pad, nav, sitemap, `llms.txt`.
7. Wiki: new `components/forge.md`; update `architecture.md` (a second
   page outside the world), `deploy.md` (any CSP change),
   `content-and-privacy.md` (Forge copy file).

## Later (not in this iteration)

- Short links: Cloudflare Worker + KV (a deliberate change to the "no Worker"
  rule), making bundles fetchable by CI with `curl`.
- Ihor's .NET CLI as a submodule (`install <url>`, `status`, `diff`,
  `rollback`), orchestrating APM as a subprocess; bundle lockfile.
- Desktop app, custom URI protocol.
- Pasting/importing from a public repo URL.

## Calls made by Claude (check these)

- Name "The Forge", route `/forge`, nav label "Forge".
- CodeMirror 6 over Monaco (CSP, size, mobile).
- One YAML document per repo as the source of truth; the form is a
  projection; the YAML view edits the selected repo's `apm.yml`.
- Repo paths relative to a shared parent folder, child paths only.
- Validation errors block downloads but not share links; review flags warn
  only.
- Link format `#b=1.<base64url(deflate-raw(yaml))>`, 8,000-char warning.
- Draft autosave in `localStorage`; OS choice remembered there too.
- Forge copy in a new `src/data/forge.ts` rather than growing `site.ts`;
  the content rule is amended to say "copy lives in `src/data/`".
- Ajv and the vendored APM schema for tests only.
- `/forge` JS budget 250 KB gzip, editor loaded lazily.
