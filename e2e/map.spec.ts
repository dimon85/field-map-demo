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
