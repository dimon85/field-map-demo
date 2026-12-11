import { expect, test, type Page } from "@playwright/test";

type LngLat = [number, number];

async function waitForFields(page: Page, count: number) {
  await expect
    .poll(() =>
      page.evaluate(() => document.querySelector<HTMLElement>(".maplibregl-map")?.dataset.fieldsRendered),
    )
    .toBe(String(count));
}

/** Screen point of a coordinate, via the test hook set in field-map.tsx. */
async function toScreen(page: Page, lngLat: LngLat) {
  return page.evaluate((p) => {
    const map = (window as unknown as {
      __fieldMap: { project(p: LngLat): { x: number; y: number }; getCanvas(): HTMLCanvasElement };
    }).__fieldMap;
    const rect = map.getCanvas().getBoundingClientRect();
    const point = map.project(p);
    return { x: rect.left + point.x, y: rect.top + point.y };
  }, lngLat);
}

async function featureState(page: Page, id: string) {
  return page.evaluate((fieldId) => {
    const map = (window as unknown as {
      __fieldMap: { getFeatureState(f: { source: string; id: string }): Record<string, boolean> };
    }).__fieldMap;
    return map.getFeatureState({ source: "fields", id: fieldId });
  }, id);
}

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
  const center = () =>
    page.evaluate(() =>
      (window as unknown as { __fieldMap: { getCenter(): { lng: number; lat: number } } }).__fieldMap.getCenter(),
    );
  await expect.poll(async () => (await center()).lng.toFixed(3)).toBe(RIDGE_CENTER[0].toFixed(3));
  await expect.poll(async () => (await center()).lat.toFixed(3)).toBe(RIDGE_CENTER[1].toFixed(3));
  await page.screenshot({ path: "e2e/screenshots/selected.png" });
});

test("the crop filter hides fields on the map", async ({ page }) => {
  await page.getByRole("checkbox", { name: /wheat/ }).uncheck();
  await waitForFields(page, 2);
});
