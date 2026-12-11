import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";
import { useFieldsStore } from "@/store/fields-store";

// Testing Library cleans up automatically only with Vitest globals, which this project does not use.
afterEach(cleanup);

// jsdom lacks pointer capture and scrollIntoView, which Radix Select calls.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.scrollIntoView ??= () => {};

// In the app the loader reads saved fields after mount; components under test start loaded.
beforeEach(() => useFieldsStore.setState({ hydrated: true }));

// jsdom has no layout, so every element is 0 px high and a virtualized list would render no rows.
// A viewport-sized clientHeight lets it render; rows still measure 0, so all of them fit.
Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 800 });
