"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bug,
  Building2,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Menu,
  Users,
  Wrench,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchExact?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard, matchExact: true },
  { label: "Customers", href: "/customers", icon: Users },
  { label: "Sites", href: "/sites", icon: Building2 },
  { label: "Contracts", href: "/contracts", icon: FileText },
  { label: "Payments", href: "/payments", icon: CreditCard },
  { label: "Service Schedule", href: "/schedule", icon: CalendarClock, matchExact: true },
  { label: "Excel Import", href: "/schedule/import", icon: FileSpreadsheet },
  { label: "Technicians", href: "/technicians", icon: Wrench },
];

function SidebarNav({
  pathname,
  compact = false,
  onNavigate,
}: {
  pathname: string;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const isActive = (item: NavItem) => {
    if (item.matchExact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  return (
    <nav className="flex flex-col gap-1 px-2 py-3">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={compact ? item.label : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              compact && "justify-center px-2"
            )}
          >
            <Icon className="size-4 shrink-0" />
            {!compact && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen w-full bg-slate-50">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden md:flex flex-col border-r border-slate-200 bg-white transition-all duration-200 shrink-0",
          collapsed ? "w-16" : "w-60"
        )}
      >
        <div
          className={cn(
            "flex h-14 items-center border-b border-slate-200 px-3",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
              <div className="flex size-7 items-center justify-center rounded-md bg-emerald-700 text-white">
                <Bug className="size-4" />
              </div>
              <span className="text-sm tracking-tight">PestControlERP</span>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="size-4" />
            ) : (
              <ChevronLeft className="size-4" />
            )}
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <SidebarNav pathname={pathname} compact={collapsed} />
        </div>

        {!collapsed && (
          <div className="border-t border-slate-200 p-3">
            <p className="text-xs font-medium text-slate-700">Operations Admin</p>
            <p className="text-[11px] text-slate-400">MongoDB Atlas Ready</p>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-6">
          <div className="flex items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button variant="outline" size="icon-sm" className="md:hidden" />
                }
              >
                <Menu className="size-4" />
                <span className="sr-only">Open navigation</span>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <SheetHeader className="border-b border-slate-200 px-4 py-3">
                  <SheetTitle className="flex items-center gap-2 text-sm">
                    <span className="flex size-7 items-center justify-center rounded-md bg-emerald-700 text-white">
                      <Bug className="size-4" />
                    </span>
                    PestControlERP
                  </SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto">
                  <SidebarNav pathname={pathname} onNavigate={() => setMobileOpen(false)} />
                </div>
              </SheetContent>
            </Sheet>
            <span className="text-sm font-medium text-slate-500 md:hidden">
              PestControlERP
            </span>
            <span className="hidden md:inline text-xs font-medium uppercase tracking-wider text-slate-400">
              Operations Workspace
            </span>
          </div>

          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
            Admin
          </span>
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
