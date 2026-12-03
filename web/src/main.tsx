import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import "./index.css"
import App from "./App.tsx"

// The cache. Created ONCE, outside any component: if it lived inside a
// component, a re-render could create a new, empty cache.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // data counts as fresh for 30 s: no refetch on every mount
      retry: 1, // the default is 3; one retry is enough against a local API
      refetchOnWindowFocus: false, // turn back on later if you want it
    },
  },
})

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* Every useQuery below this reads from and writes to queryClient. */}
    <QueryClientProvider client={queryClient}>
      <App />
      {/* The floating TanStack button at the bottom. Only rendered in development. */}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  </StrictMode>,
)