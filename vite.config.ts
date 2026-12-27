import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' https:",
  "connect-src http: ws:", // Pear's host and port are chosen by the user
  "frame-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

// Build only: the dev server relies on inline scripts and styles.
const csp: Plugin = {
  name: "csp",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: { "http-equiv": "Content-Security-Policy", content: CSP },
      injectTo: "head-prepend",
    },
  ],
};

export default defineConfig({
  base: "./", // GitHub Pages serves from a subpath
  plugins: [react(), tailwindcss(), csp],
  build: { rolldownOptions: { input: ["index.html", "overlay.html"] } },
});
