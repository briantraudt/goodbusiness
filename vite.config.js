import { defineConfig } from "vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const publicRoot = fileURLToPath(new URL("./public", import.meta.url));

export default defineConfig({
  root: "public",
  // Social cards and profile icons need stable public URLs.
  publicDir: resolve(publicRoot, "static"),
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(publicRoot, "index.html"),
        gridbook: resolve(publicRoot, "gridbook/index.html"),
        contact: resolve(publicRoot, "contact/index.html"),
        invoice: resolve(publicRoot, "invoice/index.html"),
      },
    },
  },
});
