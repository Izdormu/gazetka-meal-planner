import type { Metadata } from "next";
import Link from "next/link";
import {
  Apple,
  ArrowRight,
  Beef,
  Milk,
  Package,
  ReceiptText,
  ShoppingBasket,
  Wheat,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getDictionary } from "@/lib/i18n";

const dict = getDictionary("pl");

export const metadata: Metadata = {
  title: dict.nav.shopping,
};

const AISLE_PREVIEW = [
  { key: "produce", label: dict.shopping.aisles.produce, icon: Apple },
  { key: "meatAndFish", label: dict.shopping.aisles.meatAndFish, icon: Beef },
  { key: "dairy", label: dict.shopping.aisles.dairy, icon: Milk },
  { key: "dryGoods", label: dict.shopping.aisles.dryGoods, icon: Wheat },
] as const;

export default function ShoppingPage() {
  return (
    <div className="flex flex-col gap-5">
      <section className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {dict.shopping.title}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {dict.shopping.subtitle}
        </p>
      </section>

      {/* Receipt and flyer savings summary strip */}
      <section className="grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <ReceiptText className="h-3.5 w-3.5 text-primary" />
              <span>{dict.shopping.estimatedReceiptLabel}</span>
            </div>
            <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-foreground">
              0,00 {dict.shopping.currency}
            </p>
          </CardContent>
        </Card>

        <Card className="border-savings/25 bg-savings-soft/45">
          <CardContent className="p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-savings">
              <Package className="h-3.5 w-3.5" />
              <span>{dict.shopping.estimatedSavingsLabel}</span>
            </div>
            <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-savings">
              0,00 {dict.shopping.currency}
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Whole-package Zero Waste note */}
      <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-secondary/55 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
        <Package className="h-4 w-4 shrink-0 text-primary" />
        <span>{dict.shopping.wholePackagesNote}</span>
      </div>

      {/* Empty state card */}
      <Card>
        <CardHeader className="items-center text-center">
          <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-primary">
            <ShoppingBasket className="h-6 w-6" />
          </span>
          <CardTitle>{dict.shopping.emptyTitle}</CardTitle>
          <CardDescription>{dict.shopping.emptyDescription}</CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center">
          <Link
            id="shopping-go-to-plan-cta"
            href="/plan"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-[#155738]"
          >
            <span>{dict.shopping.goToPlanCta}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </CardContent>
      </Card>

      {/* Aisle grouping preview */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            {dict.shopping.sampleAislesTitle}
          </h2>
          <div className="flex gap-1.5">
            <Badge variant="outline">{dict.shopping.alreadyAtHomeLabel}</Badge>
            <Badge variant="accent">{dict.shopping.boughtLabel}</Badge>
          </div>
        </div>

        <div className="divide-y divide-border rounded-2xl border border-border bg-card">
          {AISLE_PREVIEW.map(({ key, label, icon: Icon }) => (
            <div
              key={key}
              className="flex items-center justify-between px-4 py-3 text-sm"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-foreground">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="font-medium text-foreground">{label}</span>
              </div>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                0
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
