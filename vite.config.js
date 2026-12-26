import { readFileSync } from "node:fs";

export default {
  base: "./",
  plugins: [
    {
      name: "wordside-dialog-assets",
      // Dialog templates reference these paths at runtime, outside Vite's asset graph.
      generateBundle() {
        for (const name of [
          "wordside.svg",
          "auth-signin.webp",
          "auth-signup.webp",
          "auth-star.webp",
          "auth-curtain.webp",
        ]) {
          const fileName = "assets/" + name;
          this.emitFile({
            type: "asset",
            fileName,
            source: readFileSync(new URL(fileName, import.meta.url)),
          });
        }
      },
    },
  ],
};
