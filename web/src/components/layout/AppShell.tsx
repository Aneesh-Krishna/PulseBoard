import type { ReactNode } from "react"
import { Activity, LayoutDashboard, Settings, ShoppingCart } from "lucide-react"
import { cn } from "@/lib/utils"
import { TenantPicker } from "./TenantPicker"

const navItems = [
    { label: "Dashboard", icon: LayoutDashboard, active: true },
    { label: "Orders", icon: ShoppingCart, active: false },
    { label: "Settings", icon: Settings, active: false },
]

/**
 * The page frame: sidebar on the left, header on top, content below it.
 *
 *  ┌──────────┬──────────────────────────┐
 *  │          │ header                   │
 *  │ sidebar  ├──────────────────────────┤
 *  │          │ main (children)          │
 *  └──────────┴──────────────────────────┘
 */
interface AppShellProps {
    title: string
    /** Shown in the header, left of the tenant picker (e.g. the live-updates badge). */
    actions?: ReactNode
    children: ReactNode
}

export function AppShell({ title, actions, children }: AppShellProps) {
    return (
        <div className="flex min-h-screen bg-background text-foreground">
            {/* Sidebar: hidden on small screens, shown from md (768px) up. */}
            <aside className="hidden w-60 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground md:flex">
                <div className="flex h-14 items-center gap-2 border-b px-4 font-semibold">
                    <Activity className="size-5 text-primary" />
                    PulseBoard
                </div>
                <nav className="flex flex-col gap-1 p-2">
                    {/* Plain buttons for now; they become router links when there are pages. */}
                    {navItems.map(({ label, icon: Icon, active }) => (
                        <button
                            key={label}
                            type="button"
                            className={cn(
                                "flex items-center gap-2 rounded-md px-3 py-2 text-left text-sm",
                                active
                                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                                    : "text-muted-foreground hover:bg-sidebar-accent/50",
                            )}
                        >
                            <Icon className="size-4" />
                            {label}
                        </button>
                    ))}
                </nav>
            </aside>

            {/* min-w-0 lets wide content (tables, charts) shrink instead of overflowing. */}
            <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex h-14 items-center justify-between border-b px-6">
                    <h1 className="text-lg font-semibold">{title}</h1>
                    <div className="flex items-center gap-3">
                        {actions}
                        <TenantPicker />
                    </div>
                </header>
                <main className="flex-1 p-6">{children}</main>
            </div>
        </div>
    )
}