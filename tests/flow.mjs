import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const tab = await browser.newPage({ viewport: { width: 1320, height: 850 } });
  tab.setDefaultTimeout(4000);
  tab.on("dialog", (d) => d.accept());
  tab.on("pageerror", (e) => console.error(e));
  // Always exercise the fictional classroom, even if a live project is configured.
  await tab.route("**/js/config.js*", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "window.WORDSIDE_CONFIG = {SUPABASE_URL:'',SUPABASE_PUBLISHABLE_KEY:''};",
    }),
  );
  await tab.route("https://**", (route) => route.abort());
  await tab.goto("http://127.0.0.1:5173");
  const click = (label) =>
    tab.getByRole("button", { name: label, exact: true }).first().click();
  const enter = async (role) => {
    await tab
      .locator(".entries")
      .getByRole("button", { name: "Sign in", exact: true })
      .click();
    await click("Explore as " + role.toLowerCase());
  };
  const fill = (n, v) => tab.locator("[name=" + n + "]").fill(v);
  const shot = async (n) => {
    await tab.waitForTimeout(400);
    if (process.env.SHOTS)
      await tab.screenshot({ path: process.env.SHOTS + "/" + n + ".jpg" });
  };
  await shot("home");
  await enter("Teacher");
  await shot("teacher");
  await click("Create assessment");
  await fill("title", "River walk");
  await fill("prompt", "Describe the river.");
  await fill("due_at", "2030-01-01T14:00");
  await click("Publish to class");
  await tab.getByText("River walk").first().waitFor();
  await click("Sign out");
  await tab.setViewportSize({ width: 390, height: 844 });
  await enter("Student");
  await shot("student");
  const open = () => tab.getByText("River walk").first().click();
  await open();
  await fill("body", "The water is still.");
  await click("Back");
  await open();
  assert.equal(
    await tab.locator("textarea").inputValue(),
    "The water is still.",
  );
  await click("Submit");
  await click("Sign out");
  await tab.setViewportSize({ width: 1200, height: 900 });
  await enter("Teacher");
  await open();
  await shot("review");
  await fill("score", "15");
  await fill("feedback", "Add an image.");
  await tab.check("[name=revise]");
  await click("Publish feedback");
  await click("Sign out");
  await enter("Student");
  await open();
  await tab.getByText("Add an image.").waitFor();
  await fill("body", "The water lies still as a mirror.");
  await click("Submit revision");
  await tab.getByText("Submission received").waitFor();
  console.log("Teacher → draft → submission → review → revision passed");
} finally {
  await browser.close();
}
