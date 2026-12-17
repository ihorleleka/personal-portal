---
id: wiki-manager
kind: runbook
scope: project-specific
status: active
last_verified: 2026-12-08
applies_to:
  - tooling
relations:
  - owns: tooling
---

# Wiki-Manager MCP Server

## Use this when

The `wiki_*` tools are missing or the `wiki-manager` server fails to connect.

## Steps

1. Check the launch config: `.mcp.json` runs `npx -y @ihorleleka/wiki-kit@0.6.0 mcp`
   (`.vscode/mcp.json` and `.codex/config.toml` are refreshed by the installer).
   Probe it by piping an MCP `initialize` request into that command and reading stderr.
2. Check Docker is running, then run `npx -y @ihorleleka/wiki-kit doctor . --live`.
3. If the install is stale or incomplete, run `npx -y @ihorleleka/wiki-kit update .`
   (or `start .` to bring the service up).
4. Tools missing at session start stay missing: reconnect the server (`/mcp`
   in Claude Code) or open a new session.

## Do not

- Do not hand-edit the generated MCP entries; rerun `wiki-kit update .` instead.

## Evidence

- `.mcp.json`
- `.vscode/mcp.json`

## Retrieval hints

wiki-manager, mcp connection closed, require is not defined, ES module scope, wiki tools missing
