import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  // El .env vive en la raiz del monorepo (junto a docker-compose.yml), no
  // dentro de packages/web, asi que hay que decirle a Vite donde buscarlo.
  envDir: path.resolve(__dirname, "../.."),
  server: {
    port: 5173,
  },
});
