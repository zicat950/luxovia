import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/luxovia/",
  plugins: [react()],
  resolve: { dedupe: ["react", "react-dom"] },
  server: { port: 5173, open: true },
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});