// Old share links were /forge/#b=…; the composer now lives at /forge/agent-bundler/.
// Fragments never reach the server, so the hub forwards them with this inline
// script (hashed into the page CSP by inlineScript). Other fragments stay.
export const LEGACY_REDIRECT = "if(/^#b=/.test(location.hash))location.replace('/forge/agent-bundler/'+location.hash)";
