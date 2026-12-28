import type { StoreSlug, UniversalMode } from "@/types/database";

/** Supported locales. Polish ('pl') is primary; Ukrainian ('uk') is planned next. */
export type Locale = "pl" | "uk";

export interface Dictionary {
  app: {
    name: string;
    tagline: string;
    description: string;
  };
  nav: {
    plan: string;
    shopping: string;
    profile: string;
    ariaLabel: string;
  };
  stores: Record<StoreSlug, string>;
  modes: Record<
    UniversalMode,
    {
      label: string;
      shortDescription: string;
      badge: string;
    }
  >;
  plan: {
    headerEyebrow: string;
    title: string;
    subtitle: string;
    activeFlyersLabel: string;
    flyerCycleHint: string;
    modeSectionTitle: string;
    modeSectionHint: string;
    zeroWasteTitle: string;
    zeroWasteDescription: string;
    smartSwapTitle: string;
    smartSwapDescription: string;
    flyerOnlyRuleTitle: string;
    flyerOnlyRuleDescription: string;
    emptyStateTitle: string;
    emptyStateDescription: string;
    generateCta: string;
    loginToSaveCta: string;
    comingNextSprintHint: string;
  };
  shopping: {
    title: string;
    subtitle: string;
    estimatedReceiptLabel: string;
    estimatedSavingsLabel: string;
    currency: string;
    wholePackagesNote: string;
    alreadyAtHomeLabel: string;
    boughtLabel: string;
    emptyTitle: string;
    emptyDescription: string;
    goToPlanCta: string;
    sampleAislesTitle: string;
    aisles: {
      produce: string;
      meatAndFish: string;
      dairy: string;
      dryGoods: string;
    };
  };
  profile: {
    title: string;
    subtitle: string;
    accountSectionTitle: string;
    signedInAs: string;
    guestTitle: string;
    guestDescription: string;
    signInCta: string;
    signOutCta: string;
    signingOut: string;
    storesTitle: string;
    storesHint: string;
    defaultModeTitle: string;
    householdTitle: string;
    householdUnit: string;
    decreaseHouseholdAria: string;
    increaseHouseholdAria: string;
    budgetTitle: string;
    budgetPlaceholder: string;
    excludedTitle: string;
    excludedHint: string;
    excludedPlaceholder: string;
    addExclusionAria: string;
    excludedEmpty: string;
    languageTitle: string;
    languagePolish: string;
    languageUkrainianSoon: string;
    savePreferencesCta: string;
    savedSuccess: string;
    savedLocallyHint: string;
  };
  auth: {
    backToApp: string;
    title: string;
    subtitle: string;
    googleCta: string;
    googleLoading: string;
    dividerOr: string;
    emailLabel: string;
    emailPlaceholder: string;
    magicLinkCta: string;
    magicLinkLoading: string;
    magicLinkSentTitle: string;
    magicLinkSentDescription: string;
    sendAnotherLink: string;
    invalidEmailError: string;
    genericAuthError: string;
    callbackError: string;
    supabaseMissingTitle: string;
    supabaseMissingDescription: string;
    footerNote: string;
  };
}
