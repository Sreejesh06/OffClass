import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    app: "src/app.ts",
    "workers/syncWorker": "src/workers/syncWorker.ts",
  },
  format: ["esm"],
  clean: true,
  noExternal: ["shared"],
});
