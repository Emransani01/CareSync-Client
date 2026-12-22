import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  // Isolate the readable CSRF cookie between tests.
  document.cookie =
    "caresync_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
});
