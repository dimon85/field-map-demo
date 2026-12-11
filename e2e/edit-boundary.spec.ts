import { expect, test, type Page } from "@playwright/test";
import { toScreen, waitForFields, waitForInView, type LngLat } from "./support/map";

// Ridge is the rectangle 32.000–32.012 E, 48.3062–48.3110 N (see src/lib/seed.ts).
const RIDGE_NE: LngLat = [32.012, 48.311];
const RIDGE_SE: LngLat = [32.012, 48.3062];
const RIDGE_SW: LngLat = [32.0, 48.3062];
const EMPTY_TO_THE_EAST: LngLat = [32.016, 48.311];
const INSIDE_SOUTH_FIELDS: LngLat = [32.012, 48.302];

async function dragCorner(page: Page, from: LngLat, to: LngLat) {
  const a = await toScreen(page, from);
  const b = await toScreen(page, to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 12 });
  await page.mouse.up();
}

const ridgeArea = (page: Page) =>
  page.locator("tbody tr").filter({ hasText: "Ridge" }).locator("td").last();
// Next.js adds its own role="alert" (route announcer), so look for ours by content.
const editError = (page: Page) => page.getByRole("alert").filter({ hasText: /\S/ });

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await waitForFields(page, 3);
  await page.getByRole("button", { name: /^Ridge/ }).click();
  await page.getByRole("button", { name: "Edit boundary" }).click();
  await expect(page.getByRole("complementary", { name: "Edit boundary of Ridge" })).toBeVisible();
  // The panel narrows the map and the camera re-fits; a drag during that would stop it.
  await waitForInView(page, [RIDGE_SW, RIDGE_NE]);
  // Nothing has moved yet, so there is nothing to save.
  await expect(page.getByRole("button", { name: "Save boundary" })).toBeDisabled();
});

test("drags a corner, shows the new area and saves it", async ({ page }) => {
  const before = Number((await ridgeArea(page).textContent())?.trim());
  await dragCorner(page, RIDGE_NE, EMPTY_TO_THE_EAST);

  const draft = page.getByTestId("draft-area");
  await expect.poll(async () => parseFloat((await draft.textContent()) ?? "0")).toBeGreaterThan(before);

  await page.getByRole("button", { name: "Save boundary" }).click();
  await expect(page.getByRole("complementary", { name: "Field Ridge" })).toBeVisible();
  await expect.poll(async () => Number((await ridgeArea(page).textContent())?.trim())).toBeGreaterThan(before);
  await page.screenshot({ path: "e2e/screenshots/edited.png" });
});

test("refuses to save a boundary that overlaps a neighbour and stays in edit mode", async ({ page }) => {
  const before = await ridgeArea(page).textContent();
  await dragCorner(page, RIDGE_SE, INSIDE_SOUTH_FIELDS);
  await page.getByRole("button", { name: "Save boundary" }).click();

  await expect(editError(page)).toContainText(/overlaps/i);
  await expect(page.getByRole("complementary", { name: "Edit boundary of Ridge" })).toBeVisible();
  await expect(ridgeArea(page)).toHaveText(before ?? "");
});

test("Esc cancels the edit and keeps the saved boundary", async ({ page }) => {
  const before = await ridgeArea(page).textContent();
  await dragCorner(page, RIDGE_NE, EMPTY_TO_THE_EAST);
  await page.keyboard.press("Escape");

  await expect(page.getByRole("complementary", { name: "Field Ridge" })).toBeVisible();
  await expect(ridgeArea(page)).toHaveText(before ?? "");
});

test("dragging a midpoint adds a corner", async ({ page }) => {
  const before = await ridgeArea(page).textContent();
  // Midpoint of Ridge's east side, pulled further east into empty land.
  await dragCorner(page, [32.012, 48.3086], [32.016, 48.3086]);
  await page.screenshot({ path: "e2e/screenshots/editing.png" });
  await page.getByRole("button", { name: "Save boundary" }).click();

  await expect(page.getByRole("complementary", { name: "Field Ridge" })).toBeVisible();
  await expect(ridgeArea(page)).not.toHaveText(before ?? "");
  const corners = await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem("field-map-demo/fields") ?? "{}");
    const ridge = stored.state.fields.find((f: { name: string }) => f.name === "Ridge");
    return ridge.geometry.coordinates[0].length - 1;
  });
  expect(corners).toBe(5);
});

test("right-click deletes a corner", async ({ page }) => {
  const before = Number((await ridgeArea(page).textContent())?.trim());
  const ne = await toScreen(page, RIDGE_NE);
  await page.mouse.click(ne.x, ne.y, { button: "right" });

  // Rectangle minus one corner is a triangle with half the area.
  const draft = page.getByTestId("draft-area");
  await expect
    .poll(async () => parseFloat((await draft.textContent()) ?? "0"))
    .toBeCloseTo(before / 2, 0);
});
