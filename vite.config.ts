import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { createHash } from "node:crypto";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  define: {
    __STOREFRONT_VERSION__: JSON.stringify(createHash("sha256")
      .update(readFileSync(path.resolve(__dirname, "dist/app.js")))
      .update(readFileSync(path.resolve(__dirname, "dist/style.css")))
      .digest("hex").slice(0, 12)),
  },
  server: {
    host: "127.0.0.1",
    port: 8175,
    hmr: {
      overlay: false,
    },
  },
  build: { outDir: "release" },
  plugins: [{
    name: "clutchvela-storefront-assets",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url?.startsWith("/ranks/")) req.url = "/src/assets" + req.url;
        if (/^\/(assets\/[\w.-]+|app\.js|style\.css)(\?|$)/.test(req.url ?? "")) req.url = "/dist" + req.url;
        next();
      });
    },
    transformIndexHtml(html) {
      const configured = loadEnv(mode, process.cwd(), "VITE_").VITE_SITE_URL || process.env.VITE_SITE_URL;
      return html.replaceAll("__PUBLIC_ORIGIN__", configured ? new URL(configured).origin : "");
    },
    closeBundle() {
      const configured = loadEnv(mode, process.cwd(), "VITE_").VITE_SITE_URL || process.env.VITE_SITE_URL;
      const origin = configured ? new URL(configured).origin : "http://127.0.0.1:8175";
      for (const name of ["robots.txt","sitemap.xml"]) {
        const template = readFileSync(path.resolve(__dirname,"public",name),"utf8");
        writeFileSync(path.resolve(__dirname,"release",name),template.replaceAll("__PUBLIC_ORIGIN__",origin));
      }
      cpSync(path.resolve(__dirname, "src/assets/ranks"), path.resolve(__dirname, "release/ranks"), {recursive: true});
      for (const name of ["assets", "app.js", "style.css"]) {
        cpSync(path.resolve(__dirname, "dist", name), path.resolve(__dirname, "release", name), { recursive: true });
      }
    },
  }, react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
}));

