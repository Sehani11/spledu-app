import "@testing-library/jest-dom";
import { afterEach, vi } from "vitest";

// Reset all mocks between tests so call-count/argument assertions don't leak.
afterEach(() => {
  vi.clearAllMocks();
});
