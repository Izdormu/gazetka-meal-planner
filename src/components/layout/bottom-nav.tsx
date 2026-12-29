"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarRange, ShoppingBasket, UserRound } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const pathname = usePathname();
  const { dict } = useLocale();

  const navItems = [
    {
      id: "nav-tab-plan",
      href: "/plan",
      label: dict.nav.plan,
      icon: CalendarRange,
    },
    {
      id: "nav-tab-shopping",
      href: "/shopping",
      label: dict.nav.shopping,
      icon: ShoppingBasket,
    },
    {
      id: "nav-tab-profile",
      href: "/profile",
      label: dict.nav.profile,
      icon: UserRound,
    },
  ] as const;

  return (
    <nav
      aria-label={dict.nav.ariaLabel}
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md border-t border-border bg-card/95 backdrop-blur-md safe-bottom-nav"
    >
      <ul className="grid grid-cols-3 px-2 pt-1.5">
        {navItems.map(({ id, href, label, icon: Icon }) => {
          const isActive =
            pathname === href || pathname.startsWith(`${href}/`);

          return (
            <li key={href}>
              <Link
                id={id}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    isActive ? "bg-accent text-primary" : "bg-transparent"
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.9} />
                </span>
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
