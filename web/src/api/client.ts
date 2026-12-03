import { API_URL } from "@/lib/config"

// Hardcoded for today: Acme Retail (DbSeeder.AcmeTenantId).
// On Day 2 this moves to a Zustand store so the user can switch tenants.
export const TENANT_ID = "11111111-1111-1111-1111-111111111111"

// Values allowed in a query string. undefined means "leave this one out".
export type QueryParams = Record<string, string | number | boolean | undefined>

/**
 * Thrown for any non-2xx response. TanStack Query catches it and puts it
 * in `error` (with isError = true), so components never check res.ok.
 */
export class ApiError extends Error {
    // Declared as a plain field: "erasableSyntaxOnly" forbids the
    // `constructor(public status: number)` shorthand.
    readonly status: number

    constructor(status: number, message: string) {
        super(message)
        this.name = "ApiError"
        this.status = status
    }
}

/**
 * GET `${API_URL}${path}?params` with the tenant header, parsed as JSON.
 *
 * <T> is the type you promise the JSON has, e.g. apiGet<KpiDto>(...).
 * TypeScript can't check that at runtime; it trusts types.ts to match the C# DTO.
 */
export async function apiGet<T>(
    path: string,
    params?: QueryParams,
    signal?: AbortSignal,
): Promise<T> {
    // URL + searchParams handle encoding ("&", spaces, ...), so we never
    // build "?a=b&c=d" by hand.
    const url = new URL(`${API_URL}${path}`)
    for (const [key, value] of Object.entries(params ?? {})) {
        if (value !== undefined) url.searchParams.set(key, String(value))
    }

    // fetch() only rejects on network errors (API not running, CORS blocked).
    // A 400 or 500 still "succeeds", which is why we check res.ok below.
    const res = await fetch(url, {
        headers: {
            Accept: "application/json",
            "X-Tenant-Id": TENANT_ID, // must match HeaderTenantProvider.HeaderName
        },
        signal, // lets TanStack Query cancel a request nobody needs any more
    })

    if (!res.ok) {
        throw new ApiError(res.status, await readErrorMessage(res))
    }

    return (await res.json()) as T
}

/**
 * The API returns ProblemDetails JSON for errors: { "title": "...", "status": 400 }.
 * Use its title when there is one, otherwise fall back to "400 Bad Request".
 */
async function readErrorMessage(res: Response): Promise<string> {
    try {
        const body = (await res.json()) as { title?: string; detail?: string }
        if (body.title) return body.detail ? `${body.title} ${body.detail}` : body.title
    } catch {
        // The body was empty or not JSON. Use the status line below.
    }
    return `${res.status} ${res.statusText}`.trim()
}