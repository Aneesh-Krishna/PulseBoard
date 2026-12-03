import path from "node:path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  // react(): JSX + fast refresh. tailwindcss(): turns class names into CSS.
  plugins: [react(), tailwindcss()],
  // Lets Vite resolve "@/..." to "src/..." at runtime (tsconfig only covers type checking).
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
})