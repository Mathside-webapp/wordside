// Keep branch-based GitHub Pages usable without a build server.
import { readFile, writeFile, copyFile, mkdir } from "node:fs/promises";
import { basename } from "node:path";
await mkdir("js/vendor", { recursive: true });
await mkdir("assets/fonts", { recursive: true });
const sdk = "node_modules/@supabase/supabase-js";
const bundle = await readFile(sdk + "/dist/umd/supabase.js", "utf8");
if (!bundle.startsWith("var supabase=")) throw Error("Check SDK bundle format");
await writeFile(
  "js/vendor/supabase.js",
  bundle + "\nexport const createClient = supabase.createClient;\n",
);
await copyFile(sdk + "/LICENSE", "js/vendor/LICENSE.txt");
const fonts = await readFile("css/fonts.css", "utf8");
for (const [, name] of fonts.matchAll(/assets\/fonts\/([\w-]+\.woff2)/g)) {
  const family = name.split("-latin-")[0];
  await copyFile(
    "node_modules/@fontsource-variable/" + family + "/files/" + name,
    "assets/fonts/" + basename(name),
  );
}
