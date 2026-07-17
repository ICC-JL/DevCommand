import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    include: [
      "pixi.js",
      "@pixi/utils",
      "@pixi/math",
      "@pixi/core",
      "@pixi/display",
      "@pixi/app",
      "@pixi/events",
      "@pixi/ticker",
      "@pixi/settings",
    ],
    exclude: ["pixi-live2d-display"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
})
