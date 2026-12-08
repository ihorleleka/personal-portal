---
id: wiki-manager
kind: runbook
scope: project-specific
status: active
last_verified: 2026-12-08
applies_to:
  - tooling
---

# Wiki-Manager MCP Server

## Use this when

The `wiki_*` tools are missing or the `wiki-manager` server fails to connect.

## Steps

1. Probe the launcher: pipe an MCP `initialize` request into
   `node .agents/run-wiki-manager.mcp.js` and read stderr.
2. `require is not defined in ES module scope` means `.agents/package.json`
   (`"type": "commonjs"`) is missing. This repo's root `package.json` declares
   `"type": "module"` (Astro), which otherwise applies to the CommonJS launcher.
   Restore it with `npx github:ihorleleka/Local-Rag-Wiki update . --force`.
3. Check Docker is running, then `npx github:ihorleleka/Local-Rag-Wiki doctor .`.
4. Tools missing at session start stay missing: reconnect the server (`/mcp`
   in Claude Code) or open a new session.

## Do not

- Do not delete `.agents/package.json` or change its module type.

## Evidence

- `.agents/package.json`
- `.agents/run-wiki-manager.mcp.js`
- `package.json`

## Retrieval hints

wiki-manager, mcp connection closed, require is not defined, ES module scope, wiki tools missing
