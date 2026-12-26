import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/js/config.js*", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "window.WORDSIDE_CONFIG={SUPABASE_URL:'',SUPABASE_PUBLISHABLE_KEY:''};",
    }),
  );
  await page.goto(process.env.DEMO_URL || "http://127.0.0.1:5198/");
  await page
    .locator(".entries")
    .getByRole("button", { name: "Sign in", exact: true })
    .click();
  await page.getByRole("button", { name: "Explore as teacher" }).click();
  const panels = [
    "Classes",
    "Activities",
    "Performance Tasks",
    "Submissions",
    "Class Record",
    "Competencies",
    "Resource Library",
    "Calendar",
    "Archive",
    "Account",
  ];
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 850 });
    for (const name of panels) {
      if (width === 390) {
        await page.getByRole("button", { name: "Menu" }).click();
        await page
          .locator("#modal")
          .getByRole("button", { name, exact: true })
          .click();
      } else
        await page
          .locator("aside")
          .getByRole("button", { name, exact: true })
          .click();
      await page.locator(".chapter-head h1").waitFor();
      assert.equal(await page.locator(".chapter-head").count(), 1);
      if (
        process.env.SHOTS &&
        ["Classes", "Performance Tasks", "Resource Library"].includes(name)
      )
        await page.screenshot({
          path: `${process.env.SHOTS}/${name.toLowerCase().replaceAll(" ", "-")}-${width}.jpg`,
        });
      assert(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth + 1,
        ),
        `${name} overflows ${width}`,
      );
    }
  }
  assert.deepEqual(errors, []);
  console.log("All teacher panels display at desktop and mobile widths");
} finally {
  await browser.close();
}
