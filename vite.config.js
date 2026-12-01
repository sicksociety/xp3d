const { resolve } = require("path");
import { defineConfig } from "vite";

// https://vitejs.dev/config/
export default defineConfig({
  base: "./",
  publicDir: "assets/public",
  plugins: [
    {
      name: "trim-bundled-license-whitespace",
      enforce: "post",
      renderChunk(code) {
        // Preserve upstream license notices while removing trailing whitespace.
        const normalized = code.replace(/\/\*![\s\S]*?\*\//g, (notice) =>
          notice.replace(/[\t ]+$/gm, ""),
        );
        return normalized === code ? null : { code: normalized, map: null };
      },
    },
  ],
  resolve: {
    alias: {
      "~": resolve(__dirname, "./node_modules/"),
      "@theme": resolve(__dirname, "./assets"),
    },
  },
  build: {
    manifest: true,
    outDir: "static",
    rollupOptions: {
      output: {
        manualChunks: {
          echarts: ["echarts", "zrender"],
        },
      },
      input: {
        index: resolve(__dirname, "assets/js/index.js"),
        page: resolve(__dirname, "assets/js/page.js"),
        setup: resolve(__dirname, "assets/js/setup.js"),
        settings: resolve(__dirname, "assets/js/settings.js"),
        challenges: resolve(__dirname, "assets/js/challenges.js"),
        scoreboard: resolve(__dirname, "assets/js/scoreboard.js"),
        notifications: resolve(__dirname, "assets/js/notifications.js"),
        teams_public: resolve(__dirname, "assets/js/teams/public.js"),
        teams_private: resolve(__dirname, "assets/js/teams/private.js"),
        teams_list: resolve(__dirname, "assets/js/teams/list.js"),
        users_public: resolve(__dirname, "assets/js/users/public.js"),
        users_private: resolve(__dirname, "assets/js/users/private.js"),
        users_list: resolve(__dirname, "assets/js/users/list.js"),
        main: resolve(__dirname, "assets/scss/main.scss"),
      },
    },
  },
});
