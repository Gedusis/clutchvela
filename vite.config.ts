import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { createHash } from "node:crypto";
import { cpSync, readFileSync, writeFileSync } from "node:fs";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const storefront = mode === "storefront" || mode === "public-preview";
  const output = mode === "public-preview" ? ".openai/public-release" : mode === "storefront" ? ".openai/storefront-release" : "release";
  return {
    define: {
      __STOREFRONT_VERSION__: JSON.stringify(createHash("sha256")
        .update(readFileSync(path.resolve(import.meta.dirname, "dist/app.js")))
        .update(readFileSync(path.resolve(import.meta.dirname, "dist/style.css")))
        .update(readFileSync(path.resolve(import.meta.dirname, "public/product-design.css")))
        .update(readFileSync(path.resolve(import.meta.dirname, "public/design-tokens.css")))
        .digest("hex").slice(0, 12)),
    },
    server: {
      host: "127.0.0.1",
      port: 8175,
      strictPort: true,
      hmr: {
        overlay: false,
      },
    },
    preview: {
      host: "127.0.0.1", port: 8176, strictPort: true,
      allowedHosts: [new URL(loadEnv(mode, process.cwd(), "VITE_").VITE_SITE_URL || "http://127.0.0.1:8176").hostname],
    },
    build: { outDir: output },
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
        return html.replaceAll("__PUBLIC_ORIGIN__", configured ? new URL(configured).origin : "").replaceAll("__CV_ASSET_VERSION__",createHash("sha256").update(readFileSync(path.resolve(import.meta.dirname,"dist/app.js"))).update(readFileSync(path.resolve(import.meta.dirname,"dist/style.css"))).update(readFileSync(path.resolve(import.meta.dirname,"public/product-design.css"))).update(readFileSync(path.resolve(import.meta.dirname,"public/design-tokens.css"))).digest("hex").slice(0,12));
      },
      closeBundle() {
        const configured = loadEnv(mode, process.cwd(), "VITE_").VITE_SITE_URL || process.env.VITE_SITE_URL;
        const origin = configured ? new URL(configured).origin : "http://127.0.0.1:8175";
        for (const name of ["robots.txt","sitemap.xml"]) {
          const template = readFileSync(path.resolve(import.meta.dirname,"public",name),"utf8");
          writeFileSync(path.resolve(import.meta.dirname, output,name),template.replaceAll("__PUBLIC_ORIGIN__",origin));
        }
        cpSync(path.resolve(import.meta.dirname, "src/assets/ranks"), path.resolve(import.meta.dirname, output, "ranks"), {recursive: true});
        for (const name of ["assets", "app.js", "style.css"]) {
          if (storefront && name === "app.js") continue; // vite.public.mjs writes the filtered script.
          cpSync(path.resolve(import.meta.dirname, "dist", name), path.resolve(import.meta.dirname, output, name), { recursive: true, filter: source => !storefront || !/^(?:avatar|career|review)-/.test(path.basename(source)) });
        }
      },
    }, react()],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
      dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
    },
  };
});
