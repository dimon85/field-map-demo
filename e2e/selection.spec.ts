import { expect, test } from "@playwright/test";
import { featureState, mapCenter, toScreen, waitForFields, type LngLat } from "./support/map";

const RIDGE_ID = "2d8f5e4a-8c3f-4e3a-9b7d-4f3a5c6d7e83";
const RIDGE_CENTER: LngLat = [32.006, 48.3086];

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await waitForFields(page, 3);
});

test("clicking a field on the map selects its row", async ({ page }) => {
  const point = await toScreen(page, RIDGE_CENTER);
  await page.mouse.click(point.x, point.y);

  await expect(page.getByRole("button", { name: "Ridge" })).toHaveAttribute("aria-pressed", "true");
  expect(await featureState(page, RIDGE_ID)).toMatchObject({ selected: true });
});

test("selecting and hovering a row highlights the field on the map", async ({ page }) => {
  await page.getByRole("button", { name: "Ridge" }).hover();
  await expect.poll(() => featureState(page, RIDGE_ID)).toMatchObject({ hover: true });

  await page.getByRole("button", { name: "Ridge" }).click();
  await expect.poll(() => featureState(page, RIDGE_ID)).toMatchObject({ selected: true });

  // The map moves to a field picked in the table.
  const center = () => mapCenter(page);
  await expect.poll(async () => (await center()).lng.toFixed(3)).toBe(RIDGE_CENTER[0].toFixed(3));
  await expect.poll(async () => (await center()).lat.toFixed(3)).toBe(RIDGE_CENTER[1].toFixed(3));
  await page.screenshot({ path: "e2e/screenshots/selected.png" });
});

test("the crop filter hides fields on the map", async ({ page }) => {
  await page.getByRole("checkbox", { name: /wheat/ }).uncheck();
  await waitForFields(page, 2);
});
