// The one place the app reads the API URL.
// Vite replaces import.meta.env.VITE_API_URL with the real value at build/dev time.
const apiUrl = import.meta.env.VITE_API_URL

if (!apiUrl) {
    // Fail loudly in dev instead of sending requests to "undefined/api/...".
    throw new Error(
        "VITE_API_URL is not set. Create web/.env.local and restart `npm run dev`."
    )
}

// Strip any trailing slash so `${API_URL}/api/orders` is always correct.
export const API_URL = apiUrl.replace(/\/+$/, "")