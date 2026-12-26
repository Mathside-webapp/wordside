import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const tab = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 920 },
  });
  tab.setDefaultTimeout(12000);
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
  await tab.goto(process.env.DEMO_URL || "http://127.0.0.1:5173");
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
  const dialog = tab.locator("#modal[open]");
  const press = (label) =>
    dialog.getByRole("button", { name: label, exact: true }).click();
  const fits = async () =>
    assert(
      await tab.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll("dialog[open]"),
        ].every((el) => el.scrollWidth <= el.clientWidth + 1),
      ),
    );
  await tab.locator(".welcome").waitFor();
  await tab.evaluate(() => {
    window.progress = [];
    new MutationObserver(() =>
      window.progress.push(document.querySelector("#busy-title").textContent),
    ).observe(document.querySelector("#busy-title"), { childList: true });
  });
  await tab.setViewportSize({ width: 390, height: 844 });
  await click("Open account");
  await press("View profile");
  await tab.getByText("Willow Grove School").waitFor();
  await tab.locator(".content").getByText("teacher@example.org").waitFor();
  await fits();
  await shot("profile");
  for (const [page, label, kind] of [
    ["Activities", "Create activity", "Activity"],
    ["Performance Tasks", "Create performance task", "Performance task"],
  ]) {
    await click("More");
    await press(page);
    await click(label);
    await fits();
    assert.equal(await dialog.locator("select[name=kind]").count(), 0);
    assert.equal(await dialog.locator("[name=kind]").inputValue(), kind);
    await shot("new-" + kind.split(" ")[0]);
    await press("Cancel");
  }
  await click("More");
  await press("Classes");
  await tab.setViewportSize({ width: 1440, height: 920 });
  await click("Create class");
  await fill("name", "Orchid");
  await fill("grade", "7");
  await fill("year", "2026–27");
  await press("Create class");
  await click("Performance Tasks");
  await click("Create performance task");
  assert.equal(
    await tab.locator('[name="kind"]').inputValue(),
    "Performance task",
  );
  await shot("performance");
  await fill("title", "Poem recital");
  await fill("prompt", "Write a sonnet.");
  await fill("due_at", "2030-01-01T14:00");
  await press("Publish to sections");
  await tab.getByText("Poem recital").first().waitFor();
  await click("Classes");
  const orchid = tab.locator("section").filter({ hasText: "Orchid" });
  await orchid.getByTitle("Manage class").click();
  await press("Archive class");
  await press("Archive class");
  await click("Archive");
  await orchid.getByTitle("Manage class").click();
  await press("Restore class");
  await press("Restore class");
  await click("Performance Tasks");
  await tab.getByText("Poem recital").first().click();
  await click("Delete assessment");
  await press("Cancel");
  await click("Delete assessment");
  await press("Delete assessment");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(
    await tab.locator(".content").getByText("Poem recital").count(),
    0,
  );
  await click("Classes");
  await orchid.getByTitle("Manage class").click();
  await press("Archive class");
  await press("Archive class");
  await click("Archive");
  await orchid.getByTitle("Manage class").click();
  await press("Delete class");
  await press("Delete class");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await orchid.count(), 0);
  await click("Competencies");
  await click("New entry");
  await fill("title", "Personal reading list");
  await fill("body", "Poetry");
  await press("Save entry");
  await tab.getByText("Personal reading list").click();
  await press("Delete entry");
  await press("Delete entry");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await tab.getByText("Personal reading list").count(), 0);
  const messages = await tab.evaluate(() => window.progress);
  for (const title of [
    "Creating class…",
    "Publishing performance task…",
    "Saving entry…",
    "Deleting entry…",
    "Deleting assessment…",
    "Deleting class…",
    "Restoring class…",
    "Archiving class…",
  ])
    assert(messages.includes(title), title);
  await click("Overview");
  for (const width of [390, 320, 768, 1100]) {
    await tab.setViewportSize({ width, height: 844 });
    await fits();
    if (width === 390) await shot("library-mobile");
    await click("Create assessment");
    await fits();
    await press("Cancel");
  }
  await tab.setViewportSize({ width: 390, height: 844 });
  await click("More");
  await press("Performance Tasks");
  await click("Create performance task");
  await fits();
  await press("Cancel");
  // Exercise the first-use flow with an empty fictional classroom.
  await tab.evaluate(() => {
    const key = "wordside:sample:1";
    const sample = JSON.parse(localStorage.getItem(key));
    for (const table of [
      "classes",
      "enrollments",
      "assignments",
      "submissions",
      "reviews",
    ])
      sample[table] = [];
    localStorage.setItem(key, JSON.stringify(sample));
  });
  await click("Open account"); await click("Sign out"); await enter("Teacher");
  await tab.setViewportSize({ width: 1440, height: 940 });
  await click("Overview");
  await shot("empty-library");
  await click("Performance Tasks");
  await click("Create performance task");
  await fill("name", "Iris");
  await fill("grade", "8");
  await fill("year", "2026–27");
  await press("Create class");
  await dialog.locator("#assign").waitFor();
  assert.equal(
    await tab.locator('[name="kind"]').inputValue(),
    "Performance task",
  );
  await press("Cancel");
  await click("Account");
  await click("View classes");
  await click("Overview");
  await fits();
  await shot("night-library");
  assert.equal(await tab.locator(".panel-ghost").count(), 0);
  await tab.emulateMedia({ reducedMotion: "no-preference" });
  await tab.evaluate(() => {
    document.querySelector('aside [data-value="Classes"]').click();
    if (!document.querySelector(".content[aria-busy] .panel-ghost"))
      throw Error("Missing skeleton");
    document.querySelector('aside [data-value="Performance Tasks"]').click();
  });
  await tab.locator(".content:not([aria-busy])").waitFor();
  await tab.getByRole("button", { name: "Create performance task" }).waitFor();
  assert.equal(await tab.locator(".panel-ghost").count(), 0);
  console.log("Teacher creation, archive, restore, entries and layouts passed");
} finally {
  await browser.close();
}

