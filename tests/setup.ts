import '@testing-library/jest-dom/vitest';

// html5-qrcode touches globals that jsdom doesn't provide; stub them.
if (typeof globalThis.navigator === 'undefined') {
  // @ts-expect-error - jsdom usually provides this, but be defensive
  globalThis.navigator = {};
}
