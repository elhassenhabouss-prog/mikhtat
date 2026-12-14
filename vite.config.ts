import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/mikhtat/",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"],
      manifest: {
        name: "مِخطاط | MIKHTAT",
        short_name: "مِخطاط",
        description: "مساحة بلا حدود لأفكارك — سبورة رقمية ذكية تعمل دون اتصال",
        lang: "ar",
        dir: "rtl",
        start_url: "/mikhtat/",
        scope: "/mikhtat/",
        display: "standalone",
        background_color: "#FBF8F1",
        theme_color: "#0B6E5F",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "icon.svg", sizes: "any", type: "image/svg+xml" }
        ]
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,json}"],
        globIgnores: ["**/fonts/Xiaolai/**"],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes("/fonts/Xiaolai/"),
            handler: "CacheFirst",
            options: { cacheName: "cjk-fonts", expiration: { maxEntries: 300 } }
          }
        ]
      }
    })
  ],
  build: {
    target: "es2020",
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react";
        }
      }
    }
  }
});
