// Runs before every Vitest test file (see `test.setupFiles` in vite.config.ts).
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { CANOPY_TEST_API_KEY, CANOPY_TEST_BASE_URL, server, TEST_BASE_URL } from '@test/server';
import '@/carbonFeatureFlags';

vi.stubEnv('VITE_LUME_API_BASE_URL', TEST_BASE_URL);
vi.stubEnv('VITE_CANOPY_API_BASE_URL', CANOPY_TEST_BASE_URL);
vi.stubEnv('VITE_CANOPY_API_KEY', CANOPY_TEST_API_KEY);

// jsdom has no ResizeObserver; Carbon's Modal and TextArea need one to mount
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

// jsdom logs "Not implemented" for scrollTo, which the router's scroll restoration calls on navigation
vi.stubGlobal('scrollTo', () => {});

// jsdom has no scrollIntoView; Carbon's Dropdown calls it on the highlighted option
Element.prototype.scrollIntoView = () => {};

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());
