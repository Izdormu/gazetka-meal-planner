import type { StoreSlug } from "@/types/database";

export type FlyerSourceKind = "official" | "pdf";

export type FlyerSourceLink = {
  id: string;
  name: string;
  url: string;
  kind: FlyerSourceKind;
};

export type FlyerStoreSources = {
  store: StoreSlug;
  links: readonly FlyerSourceLink[];
};

/**
 * Curated official and downloadable PDF flyer portals for quick 1-click access
 * in /admin/flyers. Kept client-safe (no server-only imports).
 */
export const FLYER_PDF_SOURCES: readonly FlyerStoreSources[] = [
  {
    store: "biedronka",
    links: [
      {
        id: "biedronka-official",
        name: "Biedronka.pl",
        url: "https://www.biedronka.pl/pl/gazetki",
        kind: "official",
      },
      {
        id: "biedronka-iulotka",
        name: "iUlotka.pl",
        url: "https://iulotka.pl/biedronka",
        kind: "pdf",
      },
      {
        id: "biedronka-duzerabaty",
        name: "DużeRabaty.pl",
        url: "https://duzerabaty.pl/gazetki/gazetka-biedronka",
        kind: "pdf",
      },
    ],
  },
  {
    store: "lidl",
    links: [
      {
        id: "lidl-official",
        name: "Lidl.pl",
        url: "https://www.lidl.pl/c/nasze-gazetki/s10008614",
        kind: "official",
      },
      {
        id: "lidl-iulotka",
        name: "iUlotka.pl",
        url: "https://iulotka.pl/lidl",
        kind: "pdf",
      },
      {
        id: "lidl-duzerabaty",
        name: "DużeRabaty.pl",
        url: "https://duzerabaty.pl/gazetki/gazetka-lidl",
        kind: "pdf",
      },
    ],
  },
] as const;
