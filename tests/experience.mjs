import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ reducedMotion: "reduce", colorScheme: "dark" });
  await p.addInitScript(() => localStorage.setItem("theme", "dark"));
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", async (r) => {
    const url = new URL(r.request().url());
    if (url.origin === "http://127.0.0.1:5173") return r.continue();
    if (url.pathname.startsWith("/auth/v1/")) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (url.pathname.endsWith("/signup"))
        return r.fulfill({
          json: { id: "sample", email: "pilot@example.org" },
        });
      return r.fulfill({
        status: 400,
        json: { message: "Invalid login credentials" },
      });
    }
    return r.abort();
  });
  const shot = async (name) => {
    if (process.env.SHOTS)
      await p.screenshot({ path: process.env.SHOTS + "/" + name + ".jpg" });
  };
  for (const [width, height] of [
    [1850, 940],
    [820, 1120],
    [390, 844],
    [320, 650],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto("http://127.0.0.1:5173/");
    await p.waitForSelector("#features");
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(() => scrollTo(0, 0));
    const y = (await p.locator("#features").boundingBox()).y;
    console.log(width, y);
    assert(y >= height - 1);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.equal(await p.locator("#page.dark,body.night").count(), 0);
    const tones = await p.evaluate(() =>
      [".public", ".wash", "#features", "#teachers", "#students", "footer"].map(
        (q) => getComputedStyle(document.querySelector(q)).colorScheme,
      ),
    );
    assert.deepEqual(tones, ["light", "dark", "light", "dark", "dark", "light"]);
    assert.equal(await p.locator(".drawing-frame .drawing").count(), 4);
    if (width > 1100)
      assert((await p.locator(".wash").boundingBox()).height >= 720);
    for (const trigger of [
      ".public .create-account",
      ".entries .create-account",
      "footer [data-action=signup]",
    ]) {
      await p.click(trigger);
      await p.locator("#signup").waitFor();
      await p.keyboard.press("Escape");
    }
    await p.evaluate(() => scrollTo(0, 0));
    await shot("front" + width);
    await p.click(".explore");
    await p.waitForTimeout(200);
    await shot("feature" + width);
    await p.click(".entries [data-screen='1']");
    await shot("login" + width);
    const login = p.locator("#login");
    assert((await login.locator("[type=submit]").boundingBox()).width > 210);
    const identifier = width >= 800 ? "pilot@example.org" : "sample.student";
    await login.locator("[name=username]").fill(identifier);
    const request = p.waitForRequest(
      (r) => r.url().includes("/auth/v1/token") && r.method() === "POST",
    );
    await login.locator("[name=password]").fill("local-mock-1234");
    await login.locator("[data-action=reveal]").click();
    await login.locator("[type=submit]").click();
    assert.equal(
      (await request).postDataJSON().email,
      width >= 800 ? identifier : identifier + "@student.wordside.invalid",
    );
    await p.waitForSelector("#busy[open]");
    await p.getByText("Check your sign-in details", { exact: false }).waitFor();
    await p.click("#modal [data-action=signup]");
    await shot("signup" + width);
    const signup = p.locator("#signup");
    await signup.locator("[name=username]").fill("pilot@example.org");
    assert(await signup.locator("[name=confirm]").isDisabled());
    await signup.locator("[name=password]").fill("local-mock-1234");
    assert(await signup.locator("[name=confirm]").isEnabled());
    await signup.locator("[name=confirm]").fill("different-1234");
    await signup.locator("[type=submit]").click();
    await p.getByText("Your passwords do not match.").waitFor();
    await signup.locator("[name=confirm]").fill("local-mock-1234");
    await signup.locator("[type=submit]").click();
    await signup.locator("[name=name]").fill("Sample Teacher");
    await signup.locator("[name=school]").fill("Sample School");
    await signup.locator("[name=grade_levels]").fill("Grade 9");
    await signup.locator("[type=submit]").click();
    await signup.locator("[name=terms]").check();
    const reg = p.waitForRequest(r => new URL(r.url()).pathname.endsWith("/signup") && r.method()==="POST");
    await signup.locator("[type=submit]").click();
    assert.equal((await reg).postDataJSON().data.school,"Sample School");
    await p.waitForSelector("#busy[open]");
    await p.getByText("Check your email", { exact: true }).waitFor();
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}

