import { API_URL } from "@/lib/config"

// Values allowed in a query string. undefined means "leave this one out".
export type QueryParams = Record<string, string | number | boolean | undefined>

export interface RequestOptions {
    /**
     * Sent as the X-Tenant-Id header. Required on purpose: pass null only for
     * shared lookup data such as /api/regions, so forgetting it is a compile error.
     * The hook that builds the query key passes this value too, so the
     * key and the header always name the same tenant.
     */
    tenantId: string | null
    params?: QueryParams
    signal?: AbortSignal // lets TanStack Query cancel a request nobody needs any more
}

type HttpMethod = "GET" | "PATCH"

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
export function apiGet<T>(path: string, options: RequestOptions): Promise<T> {
    return request<T>("GET", path, options)
}

/**
 * PATCH with a JSON body, e.g. apiPatch<OrderDto>("/api/orders/42/status", { status: "Paid" }, ...).
 * Used by mutations (useMutation), never by queries.
 */
export function apiPatch<T>(path: string, body: unknown, options: RequestOptions): Promise<T> {
    return request<T>("PATCH", path, options, body)
}

/**
 * The one place that talks to fetch(). apiGet and apiPatch are thin wrappers,
 * so the URL building, tenant header and error handling exist only once.
 */
async function request<T>(
    method: HttpMethod,
    path: string,
    { tenantId, params, signal }: RequestOptions,
    body?: unknown,
): Promise<T> {
    // URL + searchParams handle encoding ("&", spaces, ...), so we never
    // build "?a=b&c=d" by hand.
    const url = new URL(`${API_URL}${path}`)
    for (const [key, value] of Object.entries(params ?? {})) {
        if (value !== undefined) url.searchParams.set(key, String(value))
    }

    const headers: Record<string, string> = { Accept: "application/json" }
    if (tenantId !== null) {
        headers["X-Tenant-Id"] = tenantId // must match HeaderTenantProvider.HeaderName
    }
    if (body !== undefined) {
        // Without this, ASP.NET Core answers 415 Unsupported Media Type.
        // It is also why the CORS policy in Program.cs allows "Content-Type".
        headers["Content-Type"] = "application/json"
    }

    // fetch() only rejects on network errors (API not running, CORS blocked).
    // A 400 or 500 still "succeeds", which is why we check res.ok below.
    const res = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal,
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
