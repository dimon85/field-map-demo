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
