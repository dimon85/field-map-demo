import { expect, type Page } from "@playwright/test";

export type LngLat = [number, number];

interface TestMap {
  project(p: LngLat): { x: number; y: number };
  getCanvas(): HTMLCanvasElement;
  getCenter(): { lng: number; lat: number };
  isMoving(): boolean;
  getFeatureState(f: { source: string; id: string }): Record<string, boolean>;
}

/** Waits until MapLibre has rendered this many fields (data attribute set in field-map.tsx). */
export async function waitForFields(page: Page, count: number) {
  await expect
    .poll(() =>
      page.evaluate(
        () => document.querySelector<HTMLElement>(".maplibregl-map")?.dataset.fieldsRendered,
      ),
    )
    .toBe(String(count));
}

/** Screen point of a coordinate, via the window.__fieldMap test hook. */
export async function toScreen(page: Page, lngLat: LngLat) {
  return page.evaluate((p) => {
    const map = (window as unknown as { __fieldMap: TestMap }).__fieldMap;
    const rect = map.getCanvas().getBoundingClientRect();
    const point = map.project(p);
    return { x: rect.left + point.x, y: rect.top + point.y };
  }, lngLat);
}

export async function clickAt(page: Page, lngLat: LngLat) {
  const { x, y } = await toScreen(page, lngLat);
  await page.mouse.click(x, y);
  // Terra Draw treats two quick clicks on the same spot as a double click.
  await page.waitForTimeout(150);
}

export async function featureState(page: Page, id: string) {
  return page.evaluate(
    (fieldId) =>
      (window as unknown as { __fieldMap: TestMap }).__fieldMap.getFeatureState({
        source: "fields",
        id: fieldId,
      }),
    id,
  );
}

export async function mapCenter(page: Page) {
  return page.evaluate(() => (window as unknown as { __fieldMap: TestMap }).__fieldMap.getCenter());
}

/** Waits until the camera has stopped and every given point is on screen. */
export async function waitForInView(page: Page, points: LngLat[]) {
  await expect
    .poll(() =>
      page.evaluate((pts) => {
        const map = (window as unknown as { __fieldMap: TestMap }).__fieldMap;
        if (map.isMoving()) return false;
        const { width, height } = map.getCanvas().getBoundingClientRect();
        return pts.every((p) => {
          const { x, y } = map.project(p);
          return x >= 0 && y >= 0 && x <= width && y <= height;
        });
      }, points),
    )
    .toBe(true);
}
