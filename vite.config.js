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
        agentData: resolve(publicRoot, "agent-data/index.html"),
        chicagoFoodInspections: resolve(publicRoot, "agent-data/chicago-food-inspections/index.html"),
        gridbook: resolve(publicRoot, "gridbook/index.html"),
        contact: resolve(publicRoot, "contact/index.html"),
        invoice: resolve(publicRoot, "invoice/index.html"),
        "energy": resolve(publicRoot, "industries/energy/index.html"),
        "construction": resolve(publicRoot, "industries/construction/index.html"),
        "government-public-records": resolve(publicRoot, "industries/government-public-records/index.html"),
        "commercial-real-estate": resolve(publicRoot, "industries/commercial-real-estate/index.html"),
        "public-health-safety": resolve(publicRoot, "industries/public-health-safety/index.html"),
        "environment": resolve(publicRoot, "industries/environment/index.html"),
      },
    },
  },
});
