import type {
  MealType,
  PantryStaple,
  PlanMode,
  PlanStoreChoice,
  StoreSlug,
} from "@/types/database";

/** Supported locales. Polish ('pl') is default; Ukrainian ('ua') is fully supported. */
export type Locale = "pl" | "ua";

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
    adminFlyers: string;
    adminShort: string;
  };
  stores: Record<StoreSlug, string>;
  storeChoices: Record<
    PlanStoreChoice,
    {
      label: string;
      description: string;
    }
  >;
  modes: Record<
    PlanMode,
    {
      label: string;
      shortDescription: string;
      badge: string;
    }
  >;
  mealTypes: Record<MealType, string>;
  pantryStaples: Record<PantryStaple, string>;
  generator: {
    stepLabel: string;
    stepOf: string;
    steps: {
      store: { title: string; subtitle: string };
      params: { title: string; subtitle: string };
      mode: { title: string; subtitle: string };
      exclusions: { title: string; subtitle: string };
    };
    activeFlyersBadge: string;
    noActiveFlyersBadge: string;
    daysLabel: string;
    daysSuffix: string;
    householdLabel: string;
    budgetLabel: string;
    budgetPlaceholder: string;
    budgetOptionalHint: string;
    exclusionsLabel: string;
    exclusionsPlaceholder: string;
    addExclusionAria: string;
    quickAllergensLabel: string;
    quickAllergens: readonly string[];
    summaryTitle: string;
    staplesSectionTitle: string;
    staplesOnlyFlyerLabel: string;
    staplesOnlyFlyerDesc: string;
    staplesWithBasicsLabel: string;
    staplesWithBasicsDesc: string;
    staplesSummaryBadge: string;
    backCta: string;
    nextCta: string;
    generateCta: string;
    generatingCta: string;
    loginRequiredCta: string;
    loginRequiredHint: string;
    cancelWizardCta: string;
    errors: {
      unauthorized: string;
      invalidRequest: string;
      noActiveFlyers: string;
      noMatchingDeals: string;
      tooFewDeals: string;
      timeout: string;
      rateLimited: string;
      aiUnconfigured: string;
      aiFailed: string;
      invalidAiOutput: string;
      saveFailed: string;
      generic: string;
    };
  };
  planView: {
    newPlanCta: string;
    switcherLabel: string;
    estimatedReceiptLabel: string;
    estimatedSavingsLabel: string;
    goToShoppingCta: string;
    dayPrefix: string;
    prepTimeSuffix: string;
    servingsMacrosHint: string;
    ingredientsTitle: string;
    pantryBadge: string;
    offFlyerStapleBadge: string;
    lowDealsWarning: string;
    showStepsCta: string;
    hideStepsCta: string;
    swapMealCta: string;
    swappingMealCta: string;
    cookTwoDaysCta: string;
    cookingTwoDaysCta: string;
    swappedSuccess: string;
    cookTwoDaysSuccessPrefix: string;
    cookTwoDaysSuccessSuffix: string;
    swapFailed: string;
    swapTimeout: string;
    swapRateLimited: string;
    cookTwoDaysFailed: string;
    deletePlanCta: string;
    deletingPlanCta: string;
    deletePlanConfirmTitle: string;
    deletePlanConfirmCta: string;
    deletePlanCancelCta: string;
    deletePlanFailed: string;
    disclaimer: string;
    macroLabels: {
      kcal: string;
      protein: string;
      fat: string;
      carbs: string;
    };
    emptyMealsTitle: string;
  };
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
    checkoutTotalLabel: string;
    alreadyAtHomeTotalLabel: string;
    planSavingsLabel: string;
    switcherLabel: string;
    boughtProgressLabel: string;
    usedInMealsLabel: string;
    packagesUnit: string;
    perPackageLabel: string;
    totalNeededPrefix: string;
    onePackageLabel: string;
    currency: string;
    wholePackagesNote: string;
    alreadyAtHomeLabel: string;
    boughtLabel: string;
    emptyTitle: string;
    emptyDescription: string;
    goToPlanCta: string;
    loginRequiredTitle: string;
    loginRequiredDescription: string;
    loginCta: string;
    updateFailed: string;
    disclaimer: string;
    sampleAislesTitle: string;
    aisles: {
      produce: string;
      meatAndFish: string;
      dairy: string;
      dryGoods: string;
    };
    quickAdd: {
      title: string;
      subtitle: string;
      collapseCta: string;
      expandCta: string;
      produceTab: string;
      allDealsTab: string;
      searchPlaceholder: string;
      addCta: string;
      addingCta: string;
      manualBadge: string;
      emptyProduce: string;
      showAllCta: string;
      emptyAll: string;
      emptySearch: string;
      increaseQtyAria: string;
      decreaseQtyAria: string;
      removeItemAria: string;
      addFailed: string;
      removeFailed: string;
      alreadyInList: string;
      manualOnlyAction: string;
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
    languageUkrainian: string;
    languageUkrainianSoon: string;
    languageSwitchHint: string;
    savePreferencesCta: string;
    savedSuccess: string;
    savedLocallyHint: string;
    adminSectionTitle: string;
    adminSectionDescription: string;
    adminFlyersCta: string;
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
  adminFlyers: {
    pageTitle: string;
    eyebrow: string;
    title: string;
    subtitle: string;
    backToApp: string;
    signedInAs: string;
    forbiddenTitle: string;
    forbiddenDescription: string;
    unconfiguredTitle: string;
    unconfiguredDescription: string;
    quickSources: {
      title: string;
      tip: string;
      officialBadge: string;
      pdfBadge: string;
      activeStoreBadge: string;
      collapseCta: string;
      expandCta: string;
    };
    uploadCardTitle: string;
    uploadCardDescription: string;
    storeLabel: string;
    datePresets: {
      label: string;
      monWed: string;
      thuSat: string;
      monSat: string;
    };
    inputModes: {
      pdfFile: string;
      pdfUrl: string;
      images: string;
    };
    validFromLabel: string;
    validToLabel: string;
    pdfFileLabel: string;
    pdfDropTitle: string;
    pdfDropHint: string;
    uploadingPdfCta: string;
    pdfUrlLabel: string;
    pdfUrlPlaceholder: string;
    pdfUrlHint: string;
    filesLabel: string;
    filesDropTitle: string;
    filesDropHint: string;
    removeFileAria: string;
    parseCta: string;
    parsingCta: string;
    retryingModelPrefix: string;
    retryingFailedMiddle: string;
    retryingSwitchPrefix: string;
    retryingTimeoutNotice: string;
    runningModelStatusPrefix: string;
    elapsedSecondsUnit: string;
    retryReasons: {
      overloaded: string;
      rate_limited: string;
      not_found: string;
      timeout: string;
      invalid_output: string;
      error: string;
    };
    attemptLabel: string;
    parsedByModelLabel: string;
    addManualRowCta: string;
    previewTitle: string;
    previewCountSuffix: string;
    disclaimer: string;
    columns: {
      name: string;
      category: string;
      weightG: string;
      promoPrice: string;
      regularPrice: string;
      condition: string;
      kcal: string;
      protein: string;
      fat: string;
      carbs: string;
      actions: string;
    };
    conditionPlaceholder: string;
    regularPricePlaceholder: string;
    removeRowAria: string;
    publishCta: string;
    publishingCta: string;
    publishSuccessTitle: string;
    publishSuccessDescription: string;
    publishAnotherCta: string;
    errors: {
      tooFewFiles: string;
      tooManyFiles: string;
      invalidFileType: string;
      fileTooLarge: string;
      totalTooLarge: string;
      invalidPdfFile: string;
      pdfTooLarge: string;
      invalidPdfUrl: string;
      urlReturnedHtml: string;
      urlNotPdf: string;
      urlBlocked: string;
      urlFetchFailed: string;
      uploadStorageFailed: string;
      invalidDateRange: string;
      parseFailed: string;
      aiOverloaded: string;
      parseTimeout: string;
      validationFailed: string;
      publishFailed: string;
    };
    list: {
      title: string;
      subtitle: string;
      empty: string;
      statusActive: string;
      statusExpired: string;
      statusArchived: string;
      statusDraft: string;
      dealsCountSuffix: string;
      editDatesCta: string;
      saveDatesCta: string;
      savingDatesCta: string;
      datesUpdatedSuccess: string;
      updateDatesFailed: string;
      validFromShort: string;
      validToShort: string;
      deleteCta: string;
      deletingCta: string;
      confirmDeleteCta: string;
      cancelCta: string;
      cleanupExpiredCta: string;
      cleaningExpiredCta: string;
      confirmCleanupCta: string;
      deletedSuccess: string;
      archivedNotice: string;
      cleanupResultPrefix: string;
      cleanupDeletedLabel: string;
      cleanupArchivedLabel: string;
      cleanupNothingToDo: string;
      deleteFailed: string;
      cleanupFailed: string;
    };
  };
  adminTabs: {
    flyers: string;
    usage: string;
  };
  adminUsage: {
    pageTitle: string;
    title: string;
    subtitle: string;
    requestsCardTitle: string;
    tokensCardTitle: string;
    usedLabel: string;
    remainingLabel: string;
    limitLabel: string;
    estimateNote: string;
    periodLabel: string;
    periods: {
      today: string;
      "7d": string;
      "30d": string;
      all: string;
    };
    sortLabel: string;
    sorts: {
      tokens_desc: string;
      tokens_asc: string;
      requests_desc: string;
      recent: string;
    };
    refreshCta: string;
    refreshingCta: string;
    periodSummaryTitle: string;
    totalUsersLabel: string;
    totalRequestsLabel: string;
    totalTokensLabel: string;
    columns: {
      user: string;
      requests: string;
      inputTokens: string;
      outputTokens: string;
      totalTokens: string;
      lastActive: string;
    };
    emptyUsers: string;
    neverActive: string;
    loadFailed: string;
    cascades: {
      sectionTitle: string;
      sectionSubtitle: string;
      ptWindowNote: string;
      tasks: {
        parse_flyer: {
          title: string;
          description: string;
        };
        generate_plan: {
          title: string;
          description: string;
        };
        swap_meal: {
          title: string;
          description: string;
        };
      };
      badges: {
        auto: string;
        manualOverride: string;
        active: string;
        exhausted: string;
        reserve: string;
      };
      selectorLabel: string;
      autoOption: string;
      customOption: string;
      customPlaceholder: string;
      applyCustomCta: string;
      savingCta: string;
      savedNotice: string;
      saveFailed: string;
      rpdSuffix: string;
      poolTotalLabel: string;
      customModelLabel: string;
      editLimitAria: string;
      usedInputLabel: string;
      limitInputLabel: string;
      saveLimitCta: string;
      cancelEditCta: string;
      resetLimitCta: string;
      customLimitBadge: string;
      invalidUsedError: string;
      invalidLimitError: string;
      limitSavedNotice: string;
      limitSaveFailed: string;
    };
  };
  quota: {
    title: string;
    rollingWindowHint: string;
    adminUnlimited: string;
    plansShort: string;
    swapsShort: string;
    windowSuffix: string;
    plansCardLabel: string;
    swapsCardLabel: string;
    remainingLabel: string;
    planLimitReachedHint: string;
    swapLimitReachedHint: string;
  };
}
