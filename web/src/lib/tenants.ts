// The two tenants DbSeeder creates (AcmeTenantId and GlobexTenantId).
// Hard-coded until real login exists: then GET /api/me will return the
// tenants the signed-in user may see, and this file goes away.
export interface TenantOption {
    id: string // GUID, sent as the X-Tenant-Id header
    name: string
}

export const TENANTS: readonly TenantOption[] = [
    { id: "11111111-1111-1111-1111-111111111111", name: "Acme Retail" },
    { id: "22222222-2222-2222-2222-222222222222", name: "Globex Foods" },
]

export const DEFAULT_TENANT_ID = TENANTS[0].id
