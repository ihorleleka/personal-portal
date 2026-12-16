# ihorleleka.dev

Hi, I'm Ihor 👋 This is the source of my personal site: a 16-bit side-scrolling world with a working tool inside it.

**→ [ihorleleka.dev](https://ihorleleka.dev)** · **→ [The Forge](https://ihorleleka.dev/forge/)** · **→ [Agent Bundler](https://ihorleleka.dev/forge/agent-bundler/)**

## The Forge

[The Forge](https://ihorleleka.dev/forge/) is a hub of the open-source tools I build, for working with coding agents and for testing websites. It lists each tool with links to its page, GitHub repository and npm package, and shows ready-made sample setups.

- **[Agent Bundler](https://ihorleleka.dev/forge/agent-bundler/)** is a sub-page of the Forge. It is a web editor for AI coding-agent setups that works together with its own [CLI](https://github.com/ihorleleka/agent-bundler). Pick packages, targets, MCP servers and lifecycle steps for one or more repositories in the browser, then share the setup as a link or a `.agentbundle.yaml` file. The Agent Bundler CLI applies it with one command: it shows a review first, then does the work on your machine, delegating the package installs to Microsoft's [APM (Agent Package Manager)](https://github.com/microsoft/apm).
- **[Local RAG Wiki](https://github.com/ihorleleka/Local-Rag-Wiki)** is a searchable project wiki that gives coding agents the contracts, decisions and rules of a repository.
- **[HTTP Load Testing](https://ihorleleka.dev/forge/http-load-testing/)** is a sub-page of the Forge. It is a four-step command builder for the [HTTP Load Testing CLI](https://github.com/ihorleleka/http-load-testing): pick what to find out, which pages, how much traffic, and copy a ready command. Nothing is sent from the page, and it is built on the CLI's own option schema, so the page and the CLI cannot drift.

The Agent Bundler page:

- **Form and YAML, kept in sync**, with comments preserved.
- **Share by link.** The setup lives in the URL, so there is no account and no server.
- **Review before you install.** A plain-words panel shows the commands a setup runs, literal secrets, plain `http://` sources, local folders and unpinned versions.
- **Runs entirely in your browser.** Nothing is uploaded or tracked.

Bundles you open from a link show up as a throwaway preview, so you can look around without touching your own. **Save to library** keeps one in your browser next to the bundles you built yourself, and a selector switches between them without losing progress.

The `wiki-superpowers` sample setup installs Local RAG Wiki together with [superpowers](https://github.com/obra/superpowers) across a repository. [Try a sample two-repo setup](https://ihorleleka.dev/forge/agent-bundler/#b=1.rZC7bsMwDEV3fwWBzE7T1VvGbgUKdGck2hasB0HSbj-_iF-I0aEoEE3SJXXJe9T1lPCTREPJDbxWGRM1YISpVkMxkkqIiwYrEkibCqCGpemGbqDsKwAARuuPCnJq5gvACa4dZQMlGxnaImA9wfX9DZRkCo7Wvt-2ANO-2vlyvqyiJ3US2ObCR49CHnAeIWMkBcwedAgx6j5tdZ2TrS6G0pHptuU9mIs4enoUiqfvw5tDLLbvwZQ9ZbeSWc5D8uVTCk6KltZekFOtmDhSzegG7Og0bcE2rK2UbEeuB-lPsF90A2Q-QD04PI_qfdR_iY6iRZ4P8Ac). It's early: ideas, issues and pull requests are welcome.

## How it's built

A fully static [Astro](https://astro.build) site on Cloudflare, with a strict hash-based Content Security Policy and no third-party requests.

- The pixel-art world is drawn in code at build time (`src/world/`). There are no image assets, and phones, reduced motion and no-JS get the same scenes as plain postcards.
- The Agent Bundler page is a [Svelte](https://svelte.dev) island with a [CodeMirror](https://codemirror.net) editor. Its logic (`src/forge/`) is framework-free and tested with `node:test`.
- All copy lives in `src/data/`, and design notes live in `wiki/`.

## Run it locally

Requires Node 24. Clone with `--recurse-submodules` (or run `git submodule update --init`): the core lives in the `agent-bundler/` submodule. Run a single test file with `node --import ./tests/register-alias.mjs --test <file>`.

```sh
npm install
npm run dev     # http://localhost:4321
npm test        # build + tests
```

Deploys come from `main` through Cloudflare Workers static assets (`wrangler.jsonc`).

## License

[MIT](LICENSE). The pixel art and site copy are mine, so please don't reuse them as your own portfolio.
