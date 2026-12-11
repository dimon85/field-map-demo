import { expect, test } from "@playwright/test";
import { waitForFields } from "./support/map";

// A tab opened in the background gets no animation frames, so MapLibre finishes loading the
// style late. Drawing tools must wait for it ("Style is not done loading" otherwise).
test("the map starts without errors when animation frames are delayed", async ({ page }) => {
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    const start = performance.now();
    const holdMs = 2_000;
    window.requestAnimationFrame = (callback) => {
      const left = holdMs - (performance.now() - start);
      if (left <= 0) return raf(callback);
      setTimeout(() => raf(callback), left);
      return 0;
    };
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("./");
  // While the map is not ready, a skeleton holds its place; it goes once the map has loaded.
  const skeleton = page.getByRole("status", { name: "Loading map" });
  await expect(skeleton).toBeVisible();
  await waitForFields(page, 3);
  await expect(skeleton).toBeHidden();
  // Drawing works once the map is ready.
  await page.getByRole("button", { name: "+ Add field" }).click();
  await expect(page.getByRole("button", { name: "Cancel drawing" })).toBeVisible();
  expect(errors).toEqual([]);
});
