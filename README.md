<div align="center">

# 📈 PulseBoard

**A multi-tenant, real-time sales analytics dashboard built with ASP.NET Core, EF Core and React.**

Each tenant sees live dashboards of only its own sales: KPIs, revenue trends, regional breakdowns, and new orders pushed to the screen as they happen.

[![.NET](https://img.shields.io/badge/.NET-10-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![EF Core](https://img.shields.io/badge/EF%20Core-10-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)](https://learn.microsoft.com/ef/core/)
[![SQL Server](https://img.shields.io/badge/SQL%20Server-2022-CC2927?style=for-the-badge&logo=microsoftsqlserver&logoColor=white)](https://www.microsoft.com/sql-server)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://docs.docker.com/compose/)
[![xUnit](https://img.shields.io/badge/Tests-xUnit-5E1F87?style=for-the-badge)](https://xunit.net/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)

[Features](#-features) •
[Architecture](#-architecture) •
[Quick start](#-quick-start) •
[Tenant isolation](#-how-tenant-isolation-works) •
[Data model](#-data-model) •
[Roadmap](#-roadmap)

</div>

---

> [!NOTE]
> **Status: the 3-day version is complete.** Backend (data layer, tenant query filters with tests, seeder, REST endpoints), the React dashboard (filters, KPI tiles, charts, orders table with an optimistic status update), live orders over SignalR, and Storybook stories for the KPI cards. Login, the map, GraphQL, i18n and gRPC come later. See the [roadmap](#-roadmap).

## ✨ Features

| | Feature | Status |
|---|---|:---:|
| 🏢 | **Multi-tenancy by design.** EF Core global query filters scope every query to the current tenant, and a missing tenant matches no rows. Covered by tests. | ✅ |
| 🌱 | **Realistic, reproducible demo data.** 2 tenants, 5 regions and about 5,000 orders over 90 days, from a fixed random seed. | ✅ |
| ⚡ | **Pre-aggregated daily summaries** so charts read a small table instead of scanning every order. | ✅ |
| 🗂️ | **Query-shaped indexes.** A composite `(TenantId, CreatedAt)` index and a tenant-first clustered key on summaries. | ✅ |
| 📊 | **Dashboard API.** KPIs and sales by day (filterable by date and region), sales by region, paginated and searchable orders, order status updates. | ✅ |
| 🔴 | **Live updates.** A background simulator creates orders and SignalR pushes each one to its own tenant's group only. The browser batches them every 2 s and writes them straight into the query cache. | ✅ |
| 🖥️ | **React dashboard.** TanStack Query, Zustand, Tailwind + shadcn/ui and ECharts: date and region filters, KPI tiles, two charts (lazy-loaded) and a paged orders table with an optimistic status update. | ✅ |
| 📚 | **Storybook.** Stories for every state of the KPI cards: normal, loading, error, retrying, refreshing and empty. | ✅ |

<sub>✅ done · 🚧 in progress · 🗓️ planned</sub>

## 🏗 Architecture

```mermaid
flowchart LR
    subgraph web["🖥️ web/ (React 19 + Vite)"]
        UI["Dashboard UI<br/>TanStack Query · Zustand · ECharts"]
    end

    subgraph api["⚙️ api/"]
        API["PulseBoard.Api<br/>ASP.NET Core controllers"]
        HUB["SignalR hub<br/>tenant groups"]
        SIM["Order simulator<br/>BackgroundService"]
        DATA["PulseBoard.Data<br/>DbContext · query filters · seeder"]
    end

    DB[("🗄️ SQL Server 2022<br/>Docker")]

    UI -- "REST + X-Tenant-Id header" --> API
    HUB -. "orderCreated" .-> UI
    API --> DATA
    SIM --> DATA
    SIM -.-> HUB
    DATA --> DB
```

| Project | Responsibility |
|---|---|
| [`web/`](web) | React 19 + TypeScript (Vite): layout shell, typed API client, TanStack Query hooks, Zustand filters, ECharts, the SignalR client, Storybook |
| [`api/PulseBoard.Api`](api/PulseBoard.Api) | ASP.NET Core host: dashboard and orders controllers, the SignalR hub, the order simulator, CORS, OpenAPI, and the header-based tenant provider |
| [`api/PulseBoard.Data`](api/PulseBoard.Data) | EF Core `DbContext`, entities, migrations, tenant query filters and the seeder |
| [`api/PulseBoard.Tests`](api/PulseBoard.Tests) | xUnit tests proving tenant isolation (SQLite in memory, no Docker needed) |
| [`docker-compose.yml`](docker-compose.yml) | SQL Server 2022 in a container, with a named volume for its data |

## 🚀 Quick start

### Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- The EF Core CLI: `dotnet tool install --global dotnet-ef`

### 1. Start SQL Server

```bash
cp .env.example .env
# Edit .env and set SA_PASSWORD to a strong password
# (at least 8 characters, using upper case, lower case, digits and symbols)

docker compose up -d
```

### 2. Configure the connection string

```bash
cp api/PulseBoard.Api/appsettings.Development.example.json \
   api/PulseBoard.Api/appsettings.Development.json
```

Then set `PulseBoardConnectionString` in the new file:

```json
"ConnectionStrings": {
  "PulseBoardConnectionString": "Server=localhost,1433;Database=PulseBoard;User Id=sa;Password=<your SA_PASSWORD>;TrustServerCertificate=True"
}
```

> [!TIP]
> `.env` and `appsettings.Development.json` are git-ignored, so your secrets stay on your machine. If the connection string is missing, the API stops at startup and tells you which file to create.

### 3. Create the database and seed demo data

```bash
dotnet ef database update \
  --project api/PulseBoard.Data \
  --startup-project api/PulseBoard.Api
```

This applies the migrations and runs the seeder. Running it again is safe: the seeder does nothing if tenants already exist.

### 4. Run the API

```bash
dotnet run --project api/PulseBoard.Api
```

The API listens on **http://localhost:5188**, and the OpenAPI document is at `/openapi/v1.json` in Development.

The order simulator starts with it and logs a line for every order it creates, every 3 to 5 seconds. To switch it off, set `"Simulator": { "Enabled": false }` in `appsettings.Development.json`.

[`PulseBoard.Api.http`](api/PulseBoard.Api/PulseBoard.Api.http) has a request for every endpoint, for both tenants, plus the expected error cases. Run them from VS Code (REST Client) or Visual Studio.

### 5. Run the web app

```bash
cd web
cp .env.example .env.local   # points the app at http://localhost:5188
npm install
npm run dev
```

Open **http://localhost:5173**. The dashboard shows the last 30 days for Acme Retail, and the **Live** badge in the header turns green once the SignalR connection is up.

To see tenant isolation live, open two windows on Acme Retail and a third switched to Globex Foods. New orders appear in both Acme windows and never in the Globex one.

### 6. Browse the components in Storybook

```bash
cd web
npm run storybook
```

Open **http://localhost:6006** to see every state of the KPI cards, without the API running.

### 7. Run the tests

```bash
dotnet test api/PulseBoard.slnx
```

The tests use SQLite in memory, so they don't need Docker or SQL Server.

## 🔴 How live updates work

```mermaid
sequenceDiagram
    participant S as OrderSimulator
    participant Db as SQL Server
    participant H as DashboardHub
    participant B as Browser (Acme)
    participant Q as TanStack Query cache

    B->>H: connect /hubs/dashboard?tenantId=1111...
    H-->>B: joined group "tenant-1111..."
    loop every 3–5 s
        S->>Db: INSERT order + update DailySummary (one transaction)
        S->>H: Clients.Group("tenant-{id}").OrderCreated(...)
        H-->>B: orderCreated (only that tenant's group)
    end
    Note over B: buffered, applied every 2 s
    B->>Q: setQueryData: orders page 1 + KPI totals
    B->>Q: invalidateQueries: both charts refetch
```

- **Batching.** Events wait in a buffer and are applied every 2 seconds, so a burst of orders is one cache update and one re-render.
- **Patch or refetch.** The orders table and KPIs are patched in place, with no request. The charts are invalidated instead, so the server stays the only place that aggregates them.
- **Reconnects.** The client reconnects automatically and refetches afterwards, because events sent while it was offline are lost.
- **Background work has no tenant.** The simulator runs outside any HTTP request, so the tenant filter would match nothing. It is the one place that uses `IgnoreQueryFilters()`, with the tenant checked explicitly.

## 🔐 How tenant isolation works

Every request names its tenant in an `X-Tenant-Id` header. The `DbContext` adds a `WHERE TenantId = @tenant` clause to every query on tenant-owned tables, so a controller cannot forget to filter.

```mermaid
sequenceDiagram
    participant C as Client
    participant P as HeaderTenantProvider
    participant Db as PulseBoardDbContext
    participant SQL as SQL Server

    C->>P: GET /api/... with X-Tenant-Id: 1111...
    P-->>Db: TenantId = 1111... (null if missing or invalid)
    Db->>SQL: SELECT ... WHERE TenantId = @tenant
    SQL-->>C: Only this tenant's rows
```

The filter lives in [`PulseBoardDbContext.cs`](api/PulseBoard.Data/PulseBoardDbContext.cs):

```csharp
// Reads a property of the context, so EF sends it as a SQL parameter
// and evaluates it again on every query, not once when the model is built.
private Guid? CurrentTenantId => _tenantProvider.TenantId;

e.HasQueryFilter(o => o.TenantId == CurrentTenantId);
```

**The default is safe.** If the header is missing, malformed or sent twice, the provider returns `null`, and `TenantId = NULL` matches no rows. A bad request gets an empty result, never another tenant's data.

### Seeded tenants

| Tenant | `X-Tenant-Id` | Default locale |
|---|---|---|
| Acme Retail | `11111111-1111-1111-1111-111111111111` | `en-IN` |
| Globex Foods | `22222222-2222-2222-2222-222222222222` | `kn-IN` |

## 🗃 Data model

```mermaid
erDiagram
    TENANT ||--o{ ORDER : owns
    TENANT ||--o{ DAILY_SUMMARY : owns
    REGION ||--o{ ORDER : "placed in"
    REGION ||--o{ DAILY_SUMMARY : "summarised for"

    TENANT {
        guid Id PK
        string Name
        string DefaultLocale
    }
    REGION {
        int Id PK
        string Name
        double Latitude
        double Longitude
    }
    ORDER {
        int Id PK
        guid TenantId FK
        int RegionId FK
        decimal Amount
        string Status "Pending, Paid, Shipped or Cancelled"
        datetime CreatedAt "UTC"
    }
    DAILY_SUMMARY {
        guid TenantId PK, FK
        date Date PK
        int RegionId PK, FK
        int OrderCount
        decimal Revenue
    }
```

<details>
<summary><b>Design decisions</b></summary>

<br/>

- **`Order` is indexed on `(TenantId, CreatedAt)`.** The equality column comes first and the range column second, which matches the main query shape: one tenant over a date range.
- **`DailySummary` has the clustered key `(TenantId, Date, RegionId)`.** Rows are stored in tenant, then date order, so "this tenant's last 30 days" is one contiguous read.
- **Money is `decimal(18,2)`**, so amounts are exact and never rounded by floating point.
- **`OrderStatus` is stored as text** (`"Paid"` rather than `1`), so the table is readable when you query it by hand.
- **Regions use `Restrict` on delete.** Deleting a region is blocked instead of cascading through its order history.
- **`Tenant` and `Region` have no query filter.** Regions are shared lookup data, and the seeder's "already seeded?" check depends on `Tenants` being unfiltered.
- **Revenue rule:** cancelled orders are excluded from both `OrderCount` and `Revenue`. The seeder and the KPI endpoints must apply the same rule.

</details>

<details>
<summary><b>About the demo data</b></summary>

<br/>

[`DbSeeder`](api/PulseBoard.Data/Seeding/DbSeeder.cs) fills an empty database with:

- **2 tenants** and **5 regions**: Bengaluru, Mumbai, Delhi, Chennai and Hyderabad, with coordinates for a future map view.
- **18 to 38 orders per tenant per day** for the last **90 days**, about 5,000 in total.
- **Amounts** between 100 and 5,000.
- **Statuses** weighted at 70% Paid, 15% Shipped, 10% Pending and 5% Cancelled.
- **Daily summaries** built from the generated orders in memory, so they always agree with the order table.

A fixed random seed (`42`) means every rebuild produces the same data. Dates count back from the moment you seed, so no seeded order is ever in the future.

</details>

## 📁 Project structure

```
PulseBoard/
├── api/
│   ├── PulseBoard.Api/
│   │   ├── Controllers/                      # Dashboard and Orders endpoints
│   │   ├── Dtos/                             # JSON shapes returned to the client
│   │   ├── Hubs/                             # DashboardHub (SignalR, tenant groups)
│   │   ├── Simulation/                       # OrderSimulator (BackgroundService)
│   │   ├── Tenancy/                          # HeaderTenantProvider, [RequireTenant]
│   │   ├── Program.cs                        # DI, CORS, SignalR, EF Core, seeding hooks
│   │   ├── PulseBoard.Api.http               # sample requests for every endpoint
│   │   └── appsettings.Development.example.json
│   ├── PulseBoard.Data/
│   │   ├── Entities/                         # Tenant, Region, Order, DailySummary
│   │   ├── Migrations/
│   │   ├── Seeding/DbSeeder.cs
│   │   ├── Tenancy/ITenantProvider.cs
│   │   └── PulseBoardDbContext.cs            # mappings and query filters
│   ├── PulseBoard.Tests/                     # tenant isolation tests
│   └── PulseBoard.slnx
├── web/
│   ├── .storybook/                           # Storybook config (loads the app's CSS)
│   ├── src/
│   │   ├── api/                              # fetch helper, DTO types, query hooks, live cache patching
│   │   ├── components/                       # layout, dashboard, charts, orders, shadcn/ui, *.stories.tsx
│   │   ├── hooks/                            # useLiveOrders (SignalR), useDebouncedValue
│   │   ├── stores/                           # Zustand dashboard store
│   │   └── lib/                              # config (VITE_API_URL), formatting, dates
│   └── .env.example
├── docker-compose.yml                        # SQL Server 2022
└── .env.example
```

## 🗺 Roadmap

**Backend**
- [x] SQL Server in Docker
- [x] Entities, initial migration and indexes
- [x] Tenant query filters and the `X-Tenant-Id` provider
- [x] Deterministic demo-data seeder
- [x] REST endpoints: KPIs, sales by day, sales by region, paginated orders, order status updates
- [x] CORS for the React dev server
- [x] Test proving one tenant can never read another's data
- [x] SignalR hub with per-tenant groups
- [x] Background order simulator that pushes `orderCreated` events

**Frontend**
- [x] Vite + React 19 + TypeScript, Tailwind and shadcn/ui layout shell
- [x] Typed fetch helper, QueryClient setup and live KPI tiles
- [x] Zustand store for the tenant picker, date range and region filter
- [x] TanStack Query hooks, KPI cards, and an orders table with an optimistic status update
- [x] ECharts revenue-by-day and revenue-by-region charts
- [x] Live updates from SignalR written into the query cache, batched every 2 s
- [x] Storybook stories for the KPI card
- [x] Charts lazy-loaded with `React.lazy` + `Suspense` (ECharts is no longer in the main bundle)

**Later**
- [ ] Mapbox map of regional sales
- [ ] GraphQL (Hot Chocolate) widget
- [ ] i18n with react-i18next
- [ ] Real authentication: JWT in an HttpOnly cookie, then OIDC
- [ ] gRPC between a standalone simulator and the API

## 📓 Learning log

A line a day on what I learned and what confused me.

| Day | Learned | Confused by |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |

---

<div align="center">
<sub>Built as a hands-on learning project. All data is generated, and no real company or customer data is used.</sub>
</div>
