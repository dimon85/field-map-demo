import { expect, test } from "@playwright/test";
import { waitForFields } from "./support/map";

test("shows the farm's fields on the map with attribution", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("./");
  const canvas = page.locator("canvas.maplibregl-canvas");
  await expect(canvas).toBeVisible();
  // Wait until MapLibre has rendered the field layer.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const el = document.querySelector(".maplibregl-map");
        return el?.getAttribute("data-fields-rendered");
      }),
    )
    .toBe("3");

  await expect(page.getByText("Imagery © Esri")).toBeVisible();
  await page.screenshot({ path: "e2e/screenshots/map.png" });
  expect(errors).toEqual([]);
});

test("hiding the fields panel gives the map the room", async ({ page }) => {
  await page.goto("./");
  await waitForFields(page, 3);
  const mapWidth = () => page.locator(".maplibregl-canvas").evaluate((c) => c.clientWidth);
  const before = await mapWidth();

  await page.getByRole("button", { name: "Hide fields panel" }).click();
  await expect(page.getByRole("complementary", { name: "Fields" })).toBeHidden();
  await expect.poll(mapWidth).toBeGreaterThan(before);
});

test("with many fields only the table scrolls; the panel buttons stay in view", async ({ page }) => {
  await page.goto("./");
  await waitForFields(page, 3);
  await page.getByRole("button", { name: "+1000 test fields" }).click();
  await expect(page.getByText("1003 of 1003 fields")).toBeVisible();

  const table = page.getByRole("region", { name: "Fields table" });
  const scrolls = await table.evaluate((el) => el.scrollHeight > el.clientHeight);
  expect(scrolls).toBe(true);
  // Both buttons are reachable without scrolling the panel.
  await expect(page.getByRole("button", { name: "+1000 test fields" })).toBeInViewport();
  await expect(page.getByRole("button", { name: "Reset demo data" })).toBeInViewport();
});

test("the table renders only the rows in view and the rest on scroll", async ({ page }) => {
  await page.goto("./");
  await waitForFields(page, 3);
  await page.getByRole("button", { name: "+1000 test fields" }).click();
  await expect(page.getByText("1003 of 1003 fields")).toBeVisible();

  const table = page.getByRole("region", { name: "Fields table" });
  const rows = table.locator("tbody tr:not([aria-hidden])");
  expect(await rows.count()).toBeLessThan(100);
  const before = await rows.allTextContents();

  await table.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  // Rows rendered at the bottom were not in the DOM before the scroll.
  await expect.poll(async () => before.includes((await rows.last().textContent()) ?? "")).toBe(false);
  await expect(rows.last()).toBeInViewport();
  expect(await rows.count()).toBeLessThan(100);
});
