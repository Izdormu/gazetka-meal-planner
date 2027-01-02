"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, BarChart3, BookOpen, FileText } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface AdminNavTabsProps {
  adminEmail: string;
  title: string;
  subtitle: string;
}

export function AdminNavTabs({
  adminEmail,
  title,
  subtitle,
}: AdminNavTabsProps) {
  const pathname = usePathname();
  const { dict } = useLocale();

  const adminTabs = [
    {
      id: "admin-tab-flyers",
      href: "/admin/flyers",
      label: dict.adminTabs.flyers,
      icon: FileText,
    },
    {
      id: "admin-tab-recipes",
      href: "/admin/recipes",
      label: dict.adminTabs.recipes,
      icon: BookOpen,
    },
    {
      id: "admin-tab-usage",
      href: "/admin/usage",
      label: dict.adminTabs.usage,
      icon: BarChart3,
    },
  ] as const;

  return (
    <header className="space-y-4 border-b border-border pb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              id="admin-back-to-plan"
              href="/plan"
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{dict.adminFlyers.backToApp}</span>
            </Link>
            <Badge variant="accent">{dict.adminFlyers.eyebrow}</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {title}
          </h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>

        <Badge variant="outline" className="py-1 font-mono text-xs">
          {dict.adminFlyers.signedInAs}: {adminEmail}
        </Badge>
      </div>

      <nav
        aria-label={dict.adminFlyers.eyebrow}
        className="grid grid-cols-3 gap-1.5 rounded-2xl bg-secondary/70 p-1.5 sm:inline-flex"
      >
        {adminTabs.map(({ id, href, label, icon: Icon }) => {
          const isActive =
            pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              id={id}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition-all sm:text-sm",
                isActive
                  ? "bg-card text-primary shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
