// Compatibility entry point for the earlier batch diagnostic. The shared
// runner now finds the current browser.scenario.mjs in every work directory.
await import('../../tests/browser.mjs');
