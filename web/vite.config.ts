import path from "node:path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  // react(): JSX + fast refresh. tailwindcss(): turns class names into CSS.
  plugins: [react(), tailwindcss()],
  // Lets Vite resolve "@/..." to "src/..." at runtime (tsconfig only covers type checking).
  // import.meta.dirname is the ES-module way to get this file's folder;
  // __dirname only exists in CommonJS and makes Vite 8 print a warning.
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
})