import { readFileSync } from "node:fs";

export default {
  base: "./",
  plugins: [
    {
      name: "wordside-dialog-assets",
      // Dialog templates reference these paths at runtime, outside Vite's asset graph.
      generateBundle() {
        this.emitFile({type:"asset",fileName:"_headers",source:readFileSync(new URL("_headers",import.meta.url))});
        this.emitFile({type:"asset",fileName:"version.json",source:readFileSync(new URL("version.json",import.meta.url))});
        this.emitFile({type:"asset",fileName:"app.webmanifest",source:readFileSync(new URL("app.webmanifest",import.meta.url))});
        this.emitFile({type:"asset",fileName:"sw.js",source:readFileSync(new URL("sw.js",import.meta.url))});
        for (const name of [
          "wordside.svg", "pwa/icon-192.png", "pwa/icon-512.png",
          "clay/stories.webp", "clay/studio.webp",
          "clay/kid0.webp", "clay/kid1.webp",
          "sky/owl.webp", "sky/student.webp", "sky/teacher.webp",
          "sky/card0.webp", "sky/card1.webp", "sky/card2.webp", "sky/card3.webp",
          "auth-signin.webp",
          "auth-signup.webp",
          "auth-star.webp",
          "auth-curtain.webp",
          "moon-library.webp",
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
