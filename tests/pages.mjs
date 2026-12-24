import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { resolve } from "node:path";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  page.setDefaultTimeout(10000);
  const base = process.argv[2] || "http://localhost/wordside/";
  if (!process.argv[2])
    await page.route("**/*", async (route) => {
      const url = route.request().url();
      const file = url.slice(base.length).split("?")[0] || "index.html";
      if (!url.startsWith(base) || file.includes(".."))
        return route.fulfill({ status: 404 });
      await route
        .fulfill({ path: resolve(process.env.SITE_ROOT || ".", file) })
        .catch(() => route.fulfill({ status: 404 }));
    });
  await page.goto(base);
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  const icon = await page.evaluate(async () => {
    const image = new Image();
    image.src = document.querySelector('link[rel="icon"]').href;
    await image.decode();
    return image.naturalWidth;
  });
  assert(icon > 0);
  for (const area of [".entries", "#teachers", "#students"]) {
    await page
      .locator(area)
      .getByRole("button", { name: "Sign in", exact: true })
      .click();
    await page.locator('#login input[name="username"]').waitFor();
    assert.equal(
      await page.locator('#login input[name="username"]').getAttribute("type"),
      "text",
    );
    await page.keyboard.press("Escape");
  }
  assert.deepEqual(errors, []);
  console.log("Homepage, icon, assets and shared sign-in form loaded at", base);
} finally {
  await browser.close();
}
