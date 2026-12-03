/// <reference types="vite/client" />

// Tell TypeScript which VITE_ variables exist and what type they are.
interface ImportMetaEnv {
    readonly VITE_API_URL: string
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}