import { expect, test, type Page } from "@playwright/test";
import { clickAt, featureState, waitForFields, type LngLat } from "./support/map";

const EMPTY_AREA: LngLat[] = [
  [32.014, 48.3064],
  [32.023, 48.3064],
  [32.023, 48.3105],
  [32.014, 48.3105],
];
const OVER_SOUTH_1: LngLat[] = [
  [32.005, 48.301],
  [32.009, 48.301],
  [32.009, 48.304],
  [32.005, 48.304],
];

async function drawPolygon(page: Page, corners: LngLat[]) {
  for (const corner of corners) await clickAt(page, corner);
  await clickAt(page, corners[0]); // closing click on the first corner
}

const rows = (page: Page) => page.locator("tbody tr");
// Next.js adds its own role="alert" (route announcer), so look for ours by content.
const drawError = (page: Page) => page.getByRole("alert").filter({ hasText: /\S/ });

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await waitForFields(page, 3);
  await page.getByRole("button", { name: "+ Draw field" }).click();
});

test("draws a valid field, which becomes selected", async ({ page }) => {
  await drawPolygon(page, EMPTY_AREA);

  await expect(rows(page)).toHaveCount(4);
  const newRow = page.getByRole("button", { name: "Field 4" });
  await expect(newRow).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "+ Draw field" })).toBeVisible();
  await waitForFields(page, 4);
  await page.screenshot({ path: "e2e/screenshots/drawn.png" });
});

test("rejects a field that overlaps a neighbour and keeps drawing", async ({ page }) => {
  await drawPolygon(page, OVER_SOUTH_1);

  await expect(drawError(page)).toContainText(/Overlaps South-1 by \d+\.\d{2} ha\./);
  await expect(rows(page)).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Cancel drawing" })).toBeVisible();

  // Drawing again right away works.
  await drawPolygon(page, EMPTY_AREA);
  await expect(rows(page)).toHaveCount(4);
  await expect(drawError(page)).toHaveCount(0);
});

test("Esc cancels drawing and clicks do not select fields meanwhile", async ({ page }) => {
  await clickAt(page, [32.006, 48.3086]); // a corner inside Ridge
  expect(await featureState(page, "2d8f5e4a-8c3f-4e3a-9b7d-4f3a5c6d7e83")).not.toMatchObject({
    selected: true,
  });

  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "+ Draw field" })).toBeVisible();
  await expect(rows(page)).toHaveCount(3);
});
