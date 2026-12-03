# Onboarding Learning Project – PulseBoard (Noesys stack)

Nov 29, 2026 · @Aneesh Krishna

A small analytics dashboard app you build yourself before joining Noesys on Dec 9, 2026, covering the core technologies in the JD in 3 days.

## 1. What you'll build

**PulseBoard** is a small multi-tenant sales analytics dashboard, a miniature version of what Infoveave does. Each company (tenant) logs in, sees live dashboards of its own sales data, filters by date and region, views sales on a map, and gets new orders pushed to the screen in real time.

It's deliberately small: **3 days of about 6 hours each** before you join. In that time you cover the JD tools you've never used and that matter most day to day (TanStack Query, Zustand, Tailwind + shadcn, ECharts, SignalR in React, plus a taste of Storybook). The backend stays minimal, because .NET is already your strength. Everything else (Mapbox, GraphQL, gRPC, i18n, OIDC) moves to optional evenings after you join.

**Why this project:**

- **It's close to their product.** Infoboards with widgets, charts, maps, filters and live refresh are what Infoveave sells, and what the JD's ECharts, SignalR, Mapbox and TanStack Query point to.
- **It builds on what you know.** The backend (ASP.NET Core, EF Core, SQL Server, JWT, SignalR) is familiar ground from SmartLearn and the e-commerce platform. Most of your learning time goes to the frontend, where your gap is.
- **It shows something on day one.** If someone asks what you've been doing, you can open it and say "I built this to learn your stack."

**Scope rules:**

- One repository, two folders: `api/` (.NET) and `web/` (React).
- Fake data: a seeding script creates 2 tenants, 5 regions and about 5,000 orders across 90 days.
- No real deployment needed. Running locally with Docker for SQL Server is enough.
- Keep it on your personal GitHub. It's a learning project, so it must contain no Noesys code or data.

## 2. Architecture

**3-day version:** skip login and use a tenant picker in the UI that sends an `X-Tenant-Id` header. Run the order simulator as a `BackgroundService` inside the API instead of a separate gRPC worker. Leave the GraphQL endpoint and the map out for now. The full design below stays as the target for later.

Four parts: a React front end, an ASP.NET Core API, a background order generator, and SQL Server.

| Part | Tech | What it does |
| --- | --- | --- |
| `web/` | React 19 + TypeScript (Vite), TanStack Query, Zustand, Tailwind + shadcn/ui, ECharts, Mapbox GL, Storybook, react-i18next | Login, dashboard page with KPI cards, charts, a map and an orders table; live updates |
| `api/PulseBoard.Api` | ASP.NET Core (.NET 10): controllers, JWT auth, SignalR hub, GraphQL endpoint (Hot Chocolate) | REST and GraphQL for the dashboard, pushes new orders over SignalR |
| `api/PulseBoard.Data` | EF Core + SQL Server | Entities, migrations, seeding, tenant query filter |
| `api/PulseBoard.Simulator` | .NET worker service + gRPC client | Creates a fake order every few seconds and sends it to the API over gRPC |
| SQL Server | Docker container | Stores tenants, users, regions, orders and daily summaries |

### How a live order flows

1. The **Simulator** creates a random order for a random tenant every 3–5 seconds.
2. It sends the order to the API's **gRPC** `OrderIngest` service (service-to-service call, as the JD mentions).
3. The API saves it with **EF Core**, updates the daily summary row, and calls `IHubContext<DashboardHub>` to send `orderCreated` to the SignalR group for that tenant.
4. The React app is connected to **SignalR** and has joined its tenant's group. When `orderCreated` arrives, it updates the **TanStack Query** cache (adds the order to the table and bumps the KPI numbers) without a full refetch.
5. Charts built with **ECharts** read from the same cache, so they update automatically.

### How a normal page load works

1. The user logs in with email and password and gets a **JWT** in an HttpOnly cookie.
2. The dashboard page calls REST endpoints through **TanStack Query** (`useQuery`) for KPIs, sales by day and orders. One widget uses **GraphQL** instead, so you see both styles.
3. Filters (date range, region) live in a **Zustand** store. Changing them changes the query keys, so TanStack Query fetches and caches each combination.

### Folder layout

```
pulseboard/
  api/
    PulseBoard.Api/          controllers, hubs, GraphQL, gRPC service, auth
    PulseBoard.Data/         DbContext, entities, migrations, seed
    PulseBoard.Simulator/    worker + gRPC client
    PulseBoard.Tests/        xUnit tests
    protos/orders.proto
  web/
    src/
      api/          fetch helpers and query hooks
      components/   UI components (each with a .stories.tsx)
      features/     dashboard, orders, auth
      stores/       Zustand stores
      i18n/         en.json, kn.json
  docker-compose.yml   SQL Server
```

## 3. Data model and API

### Tables (EF Core entities)

| Entity | Key fields | Notes |
| --- | --- | --- |
| Tenant | Id, Name, DefaultLocale | Two seeded tenants |
| User | Id, TenantId, Email, PasswordHash, Role (Admin / Viewer) | Use ASP.NET Core Identity or a simple hasher |
| Region | Id, Name, Latitude, Longitude | Five Indian cities, for the map |
| Order | Id, TenantId, RegionId, Amount, Status, CreatedAt | About 5,000 seeded per tenant; index on (TenantId, CreatedAt) |
| DailySummary | TenantId, Date, RegionId, OrderCount, Revenue | Pre-aggregated, so charts don't scan all orders |

**Multi-tenancy:** every tenant-owned entity has `TenantId`. Add an EF Core **global query filter** that reads the tenant from the logged-in user's JWT claim, so one tenant can never see another's data. Write a test that proves it.

### REST endpoints

| Method | Route | Returns |
| --- | --- | --- |
| POST | `/api/auth/login` | Sets the JWT cookie |
| POST | `/api/auth/logout` | Clears the cookie |
| GET | `/api/me` | Current user, tenant and role |
| GET | `/api/dashboard/kpis?from&to&regionId` | Total revenue, order count, average order value |
| GET | `/api/dashboard/sales-by-day?from&to&regionId` | Revenue per day (from DailySummary) |
| GET | `/api/dashboard/sales-by-region?from&to` | Revenue per region, with coordinates |
| GET | `/api/orders?page&pageSize&status&search` | Paginated orders |
| PATCH | `/api/orders/{id}/status` | Update an order's status (Admin only) |

### GraphQL (Hot Chocolate)

One endpoint at `/graphql` with a query like:

```graphql
query {
  topRegions(from: "2026-11-01", to: "2026-11-30", take: 3) {
    name
    revenue
    orderCount
  }
}
```

Use it for one dashboard widget only. The goal is to understand how GraphQL differs from REST, not to replace REST.

### SignalR

- Hub at `/hubs/dashboard`, with `[Authorize]`.
- On connect, add the connection to the group `tenant-{tenantId}`.
- Server event: `orderCreated` with `{ id, regionId, amount, status, createdAt }`.

### gRPC

`protos/orders.proto`:

```protobuf
syntax = "proto3";
service OrderIngest {
  rpc CreateOrder (CreateOrderRequest) returns (CreateOrderReply);
}
message CreateOrderRequest {
  string tenant_id = 1;
  int32 region_id = 2;
  double amount = 3;
}
message CreateOrderReply {
  string order_id = 1;
}
```

The simulator authenticates with a simple API key header. In a real system you'd use mTLS or a service token.

## 4. Three-day plan

About 6 hours a day, 18 hours in total. Each day ends with a **done when** check. If you fall behind, cut the optional items in Day 3 rather than the TanStack Query and Zustand work on Day 2, which is the most important part.

### Day 1: minimal backend and React setup

- [ ] **Hours 1–2:** create the API project and the data project. Run SQL Server in Docker. Write the Tenant, Region, Order and DailySummary entities, create a migration, and seed 2 tenants, 5 regions and a few thousand orders.
- [ ] **Hours 3–4:** REST endpoints for KPIs, sales by day, sales by region, paginated orders and order status updates. Read the tenant from an `X-Tenant-Id` header and use a global query filter. Use `AsNoTracking` and `Select` projections, and enable CORS for the React dev server.
- [ ] **Hours 5–6:** create the React + TypeScript app with Vite, add Tailwind and shadcn/ui, build a responsive layout shell (sidebar, header, content), set up the `QueryClient` and write typed fetch helpers.

**Done when:** the React app shows real KPI numbers from your API.

### Day 2: TanStack Query, Zustand and ECharts

- [ ] **Hours 1–2:** a Zustand store for the tenant picker, the date range and the region filter, read with selectors. Query hooks for KPIs and sales by day with the filters in the query keys. KPI cards with loading skeletons and error states. Install React Query Devtools.
- [ ] **Hours 3–4:** an orders table with server-side pagination (`placeholderData: keepPreviousData`), and a status-change mutation with an optimistic update and rollback on error.
- [ ] **Hours 5–6:** ECharts: a revenue-by-day line chart and a revenue-by-region bar chart, with memoised `option` objects and resize handling. Arrange everything in a grid that works on mobile and desktop.

**Done when:** changing a filter refetches only what depends on it, going back to an earlier filter is instant from the cache, and the charts update with the filters.

### Day 3: real time, and a first look at Storybook

- [ ] **Hours 1–3:** SignalR. Add a hub with tenant groups, and a `BackgroundService` that creates a random order every few seconds, saves it and sends `orderCreated` to the tenant's group. In React, connect in a `useEffect` with cleanup and automatic reconnect, patch the orders and KPI caches with `setQueryData`, and batch the updates every couple of seconds.
- [ ] **Hours 4–5:** Storybook. Add it to the project and write stories for the KPI card (loading, error, normal). Lazy-load the charts with `React.lazy` + `Suspense`.
- [ ] **Hour 6:** write a README with how to run it and a short learning log, and push to GitHub.

**Done when:** new orders appear live in two browser windows on the same tenant and never on the other tenant, and you can explain the whole app in a few minutes without notes.

### Moved to after you join (optional evenings)

Do these only if your first weeks leave you energy, and in order of what the Noesys codebase actually uses:

1. Mapbox map of regions (you've used Mapbox before, so this is quick).
2. GraphQL with Hot Chocolate for one widget.
3. Internationalisation with react-i18next and `Intl` formatting.
4. Real login: JWT in an HttpOnly cookie, then OIDC with Authorization Code + PKCE.
5. gRPC: move the simulator into its own worker that calls the API over gRPC.
6. Tests with Vitest and React Testing Library.
7. Whatever else their codebase uses: MobX, Mantine, SCSS or Emotion.

## 5. JD coverage checklist

Every skill named in the Noesys JD, where you practise it, and how new it is for you.

| JD skill | Where in PulseBoard | When | Your starting point |
| --- | --- | --- | --- |
| React (functional components, Hooks) | Whole web app; custom hooks | Days 1–3 | Used React + Redux on the marketplace |
| TypeScript, modern JS, immutable state | Typed API layer, DTO types, optimistic updates | Days 1–2 | Used TypeScript in NestJS and Angular |
| REST APIs | Dashboard and orders endpoints | Day 1 | Strong |
| Zustand (client state) | Tenant picker and filters store | Day 2 | New |
| TanStack Query (server state) | All data fetching, pagination, optimistic mutation | Day 2 | New |
| Component design system, Tailwind, headless primitives | shadcn/ui (built on Radix) styled with Tailwind | Days 1–2 | Used Ant Design |
| ECharts | Revenue line chart and region bar chart | Day 2 | New |
| Responsive layout, reusable components | Layout shell and dashboard grid | Days 1–2 | Some |
| SignalR (real-time) | Dashboard hub, tenant groups, live cache updates | Day 3 | Used in SmartLearn |
| Storybook | Stories for the KPI card | Day 3 | New |
| Frontend performance | Lazy-loaded charts, batched live updates | Day 3 | Some |
| C#, .NET, ASP.NET Core, DI | The API and background service | Days 1, 3 | Strong |
| EF Core, LINQ, SQL Server | Entities, migration, projections, query filter | Day 1 | Strong |
| Mapbox | Region map | Later | Used Mapbox search on the marketplace |
| GraphQL | `topRegions` widget | Later | New |
| Internationalisation | react-i18next + `Intl` | Later | Used react-intl |
| JWT, OAuth, OpenID Connect | Cookie login, then OIDC + PKCE | Later | Strong on JWT; OIDC from your marketplace work |
| gRPC (service-to-service) | Separate simulator worker | Later | New |
| MobX, Mantine, SCSS, Emotion, React Native | Only if the codebase uses them | Later | New (AntD CSS-in-JS is close to Emotion) |
| Information security responsibility | Tenant isolation, secrets kept out of Git | Day 1 | Strong (Credential Vault) |

## 6. Learning rules and official docs

### Rules for this project

1. **You type the code.** Use AI as a tutor: ask it to explain a concept, review your code, or tell you why something fails. Don't let it write whole files. The goal is that you can do this without AI if Noesys doesn't allow it.
2. **Read the official docs first** for each new tool (list below). Each has a short getting-started guide. Spend 30–45 minutes on it before you start coding.
3. **Commit at the end of every day** with a clear message, so your GitHub shows steady progress.
4. **Keep a short learning log** in the README: one line per day on what you learned and what confused you. This is also good material for your first conversations with the team.
5. **Don't polish.** Working and understood beats pretty. Ugly styling is fine.
6. **Watch your hours.** About 6 hours a day is enough. Arriving rested on 9 December matters more than finishing every stretch goal.

### Official documentation

| Tool | Where to start |
| --- | --- |
| React | [react.dev/learn](https://react.dev/learn) |
| TypeScript with React | [react.dev/learn/typescript](https://react.dev/learn/typescript) |
| TanStack Query | [tanstack.com/query](https://tanstack.com/query/latest) |
| Zustand | [zustand docs](https://zustand.docs.pmnd.rs/) |
| Tailwind CSS | [tailwindcss.com/docs](https://tailwindcss.com/docs) |
| shadcn/ui | [ui.shadcn.com/docs](https://ui.shadcn.com/docs) |
| ECharts | [echarts.apache.org handbook](https://echarts.apache.org/handbook/en/get-started/) |
| Mapbox GL JS | [docs.mapbox.com/mapbox-gl-js](https://docs.mapbox.com/mapbox-gl-js/guides/) |
| Storybook | [storybook.js.org/docs](https://storybook.js.org/docs) |
| react-i18next | [react.i18next.com](https://react.i18next.com/) |
| ASP.NET Core SignalR | [Microsoft Learn: SignalR](https://learn.microsoft.com/aspnet/core/signalr/introduction) |
| gRPC in .NET | [Microsoft Learn: gRPC](https://learn.microsoft.com/aspnet/core/grpc/) |
| Hot Chocolate (GraphQL) | [chillicream.com/docs/hotchocolate](https://chillicream.com/docs/hotchocolate) |
| EF Core global query filters | [Microsoft Learn: query filters](https://learn.microsoft.com/ef/core/querying/filters) |

I haven't opened each of these pages just now, and URLs sometimes move. If one doesn't load, search for the tool's name plus "docs".

### On your first days at Noesys

Once you see their real codebase, compare it with PulseBoard: which libraries match, which differ (for example MobX instead of Zustand, or Mantine instead of shadcn), and how they structure folders and queries. Adjust your evening learning to fill whatever gaps you find.
