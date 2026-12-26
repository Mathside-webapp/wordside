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
  const post = "Through the looking glass";
  const open = () => tab.getByText(post, { exact: true }).first().click();
  await click("Classes");
  await tab.getByTitle("Manage class").first().click();
  await press("Edit class");
  await dialog.locator(".themes label").filter({ hasText: "Enchanted Forest" }).click();
  await shot("choose-cover");
  await press("Save changes");
  await tab.locator(".room-banner.Stories").waitFor();
  await click("Activities");
  await click("Create activity");
  await fill("title", post);
  await fill("prompt", "Read and respond.");
  await fill("passage", "## Chapter one\nA **mirror**.");
  await press("Preview");
  await dialog.getByRole("heading", { name: "Chapter one" }).waitFor();
  await press("New");
  await dialog.locator(".make-skill input").fill("Use evidence");
  await press("Add competency");
  await dialog.locator(".make-skill").waitFor({ state: "hidden" });
  assert.equal(
    await dialog.locator("[name=competency]").inputValue(),
    "Use evidence",
  );
  await tab
    .locator("#assign [type=file]")
    .setInputFiles({
      name: "story.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Sample reading"),
    });
  await fill("due_at", "2030-01-01T14:00");
  for (const [i, type] of [
    "Multiple choice",
    "Short answer",
    "Essay",
  ].entries()) {
    await press("Add question");
    await dialog.locator(".q-type").nth(i).selectOption(type);
    await dialog
      .locator(".q-card textarea")
      .nth(i)
      .fill("Question text " + i);
    if (!i) {
      await dialog.locator(".choices input").nth(0).fill("Mirror");
      await dialog.locator(".choices input").nth(1).fill("Glass");
    }
  }
  await tab.setViewportSize({ width: 360, height: 800 });
  await fits();
  await shot("questions");
  await press("Publish to sections");
  await tab.getByText(post).first().waitFor();
  await click("Overview");
  await click("Create");
  await press("Create performance task");
  assert.equal(await dialog.locator("[name=category]:visible").count(), 0);
  await fill("title", "Hidden task");
  await fill("prompt", "Prepare a reading.");
  await tab.selectOption("[name=timing]", "later");
  await fill("release", "2029-01-01T14:00");
  await fill("due_at", "2030-01-01T14:00");
  await fits();
  await press("Schedule post");
  await tab.getByText("Hidden task").first().waitFor();
  await tab.setViewportSize({ width: 1280, height: 900 });
  await click("Open account");
  await click("Sign out");
  await enter("Student");
  await tab.locator(".content").waitFor();
  await click("Tasks");
  assert.equal(await tab.getByText("Hidden task").count(), 0);
  await open();
  await tab.getByRole("heading", { name: "Chapter one" }).waitFor();
  const file = tab.waitForEvent("download");
  await click("story.txt");
  assert.equal((await file).suggestedFilename(), "story.txt");
  await tab.check("[name=q0][value=Mirror]");
  await fill("q1", "My short answer");
  await fill("q2", "My essay");
  await click("Back");
  await open();
  assert(await tab.isChecked("[name=q0][value=Mirror]"));
  assert.equal(await tab.inputValue("[name=q1]"), "My short answer");
  await click("Submit");
  await tab.getByText("Submission received").waitFor();
  await click("Sign out");
  await enter("Teacher");
  await open();
  await tab.getByText("My essay", { exact: true }).waitFor();
  await fill("score", "18");
  await fill("feedback", "Well done.");
  await click("Publish feedback");
  await tab.locator("#grade").waitFor({ state: "hidden" });
  await click("Class Record");
  await tab
    .locator(".record-scroll")
    .getByText("18", { exact: true })
    .first()
    .waitFor();
  await shot("scores");
  const download = tab.waitForEvent("download");
  await click("Export Excel");
  const { unzipSync, strFromU8 } = await import("fflate");
  const { readFile } = await import("node:fs/promises");
  const xml = strFromU8(
    unzipSync(await readFile(await (await download).path()))[
      "xl/worksheets/sheet1.xml"
    ],
  );
  assert(xml.includes(post) && xml.includes("<v>18</v>"));
  await tab.setViewportSize({ width: 360, height: 800 });
  await fits();
  await shot("phone-scores");
  await click("View roster");
  await fits();
  await shot("phone-roster");
  console.log(
    "Covers, editor, competency, questions, download, scheduling, drafts, review and Excel passed",
  );
} finally {
  await browser.close();
}

