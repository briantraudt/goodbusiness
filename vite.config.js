import { defineConfig } from "vite";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const publicRoot = fileURLToPath(new URL("./public", import.meta.url));

const datasetCatalog = JSON.parse(readFileSync(new URL("./data/agent-data/catalog.json", import.meta.url), "utf8"));
const datasetInputs = Object.fromEntries(datasetCatalog.datasets.filter(d => d.resource_type === "dataset" && d.id !== "chicago-food-inspections").map(d => [d.id, resolve(publicRoot, "agent-data", d.id, "index.html")]));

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
        about: resolve(publicRoot, "about/index.html"),
        portfolio: resolve(publicRoot, "portfolio/index.html"),
        agentData: resolve(publicRoot, "agent-data/index.html"),
        ...datasetInputs,
        chicagoFoodInspections: resolve(publicRoot, "agent-data/chicago-food-inspections/index.html"),
        gridbook: resolve(publicRoot, "gridbook/index.html"),
        contact: resolve(publicRoot, "contact/index.html"),
        customBuild: resolve(publicRoot, "build/index.html"),
        invoice: resolve(publicRoot, "invoice/index.html"),
        expenseReports: resolve(publicRoot, "expensereports/index.html"),
        humanmark: resolve(publicRoot, "humanmark/index.html"),
        journal: resolve(publicRoot, "journal/index.html"),
        workout: resolve(publicRoot, "workout/index.html"),
        journalPrayers: resolve(publicRoot, "journal/prayers/index.html"),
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



