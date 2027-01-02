import type { Dictionary } from "./types";

export const plDictionary: Dictionary = {
  app: {
    name: "GazetkaPlan",
    tagline: "100% z gazetek Biedronki i Lidla",
    description:
      "AI planer posiłków tworzony wyłącznie z aktualnych promocji w Biedronce i Lidlu. Całe opakowania, Zero Waste i Smart Swap.",
  },
  nav: {
    plan: "Plan",
    shopping: "Koszyk",
    profile: "Profil",
    ariaLabel: "Nawigacja główna",
    adminFlyers: "Gazetki (Admin)",
    adminShort: "Admin",
  },
  stores: {
    biedronka: "Biedronka",
    lidl: "Lidl",
  },
  storeChoices: {
    biedronka: {
      label: "Biedronka",
      description: "Wszystkie posiłki wyłącznie z aktualnej gazetki Biedronki.",
    },
    lidl: {
      label: "Lidl",
      description: "Wszystkie posiłki wyłącznie z aktualnej gazetki Lidla.",
    },
    mix: {
      label: "Mix (Biedronka + Lidl)",
      description: "Łącz najlepsze promocje z obu sieci w jednym planie.",
    },
  },
  modes: {
    high_protein: {
      label: "Wysokie Białko",
      shortDescription:
        "Maksimum białka z aktualnych promocji na mięso, nabiał i strączki.",
      badge: "Białko+",
    },
    airfryer_15m: {
      label: "AirFryer <15 min",
      shortDescription:
        "Szybkie dania z frytkownicy beztłuszczowej gotowe w kwadrans.",
      badge: "<15 min",
    },
    budget: {
      label: "Budżetowy",
      shortDescription:
        "Najniższy koszt porcji z pełnym wykorzystaniem promocji tygodniowych.",
      badge: "Najtaniej",
    },
    student: {
      label: "Studencki",
      shortDescription:
        "Minimum sprzętu, proste kroki i niski rachunek przy kasie.",
      badge: "Prosto",
    },
    vege: {
      label: "Wegetariański",
      shortDescription:
        "Bezmięsne posiłki wyłącznie z warzyw, nabiału i kasz z gazetki.",
      badge: "Vege",
    },
    lactose_free: {
      label: "Bez laktozy",
      shortDescription:
        "Menu z pominięciem produktów zawierających laktozę z gazetki.",
      badge: "Bez laktozy",
    },
  },
  mealTypes: {
    breakfast: "Śniadanie",
    lunch: "Obiad",
    dinner: "Kolacja",
    snack: "Przekąska",
  },
  pantryStaples: {
    salt: "Sól",
    pepper: "Pieprz",
    oil: "Olej",
    water: "Woda",
  },
  generator: {
    stepLabel: "Krok",
    stepOf: "z",
    steps: {
      store: {
        title: "Wybierz sklep",
        subtitle: "Skąd bierzemy promocje na ten tydzień?",
      },
      params: {
        title: "Liczba dni i budżet",
        subtitle: "Dopasuj plan do domowników i portfela.",
      },
      mode: {
        title: "Wybierz tryb",
        subtitle: "Te same promocje, inny styl gotowania.",
      },
      exclusions: {
        title: "Wykluczenia i start",
        subtitle: "Oznacz alergeny lub nielubiane składniki.",
      },
    },
    activeFlyersBadge: "aktywne gazetki",
    activeDealsBadge: "promocji",
    noActiveFlyersBadge: "brak aktywnej gazetki",
    noActiveDealsNextBlocked:
      "Ten sklep nie ma teraz żadnych aktywnych promocji. Wybierz inny sklep lub tryb Mix.",
    daysLabel: "Liczba dni planu",
    daysSuffix: "dni",
    householdLabel: "Liczba osób",
    budgetLabel: "Budżet na cały plan (zł)",
    planBudgetLabelPrefix: "Budżet na cały plan",
    budgetPerPersonDayPrefix: "To około",
    budgetPerPersonDaySuffix: "zł / os. / dzień",
    budgetPlaceholder: "np. 200",
    budgetOptionalHint: "Opcjonalnie — Gemini postara się zmieścić w limicie.",
    budgetTightWarning:
      "Budżet jest napięty — dania będą prostsze i częściej się powtórzą. Rozważ włączenie podstawowych produktów.",
    budgetComfortableHint: "Realistyczny budżet na ten plan.",
    budgetWholePackageNote:
      "Końcowy paragon może nieco przekroczyć budżet przez zaokrąglanie do pełnych opakowań (szczególnie w trybie Wysokie Białko).",
    retryGenerateCta: "Spróbuj ponownie",
    budgetTooLowErrorPrefix: "Minimalny realistyczny budżet dla tego planu to",
    budgetTooHighErrorPrefix: "Maksymalny obsługiwany budżet dla tego planu to",
    exclusionsLabel: "Wykluczone składniki / alergeny",
    exclusionsPlaceholder: "np. orzechy, seler",
    addExclusionAria: "Dodaj wykluczenie",
    exclusionTooShort: "Wpisz co najmniej 2 znaki.",
    exclusionTooLong: "Maksymalnie 35 znaków na jedno wykluczenie.",
    exclusionInvalidChars:
      "Dozwolone są tylko litery, cyfry, spacje i myślnik.",
    exclusionLimitReached: "Możesz dodać maksymalnie 12 wykluczeń.",
    conflictVegeWarning:
      "Tryb Wegetariański bez jajek i nabiału mocno ogranicza wybór — włącz „Gazetka + podstawowe produkty”, jeśli plan będzie zbyt ubogi.",
    conflictHighProteinWarning:
      "Wykluczono wiele źródeł białka w trybie Wysokie Białko — wybór produktów z gazetki może być ograniczony.",
    quickAllergensLabel: "Szybki wybór",
    quickAllergens: ["laktoza", "gluten", "orzechy", "ryby", "soja", "jaja"],
    summaryTitle: "Podsumowanie planu",
    staplesSectionTitle: "Zakres produktów",
    staplesOnlyFlyerLabel: "Tylko z gazetki",
    staplesOnlyFlyerDesc:
      "100% promocje z wybranej gazetki (+ sól, pieprz, olej, woda).",
    staplesWithBasicsLabel: "Gazetka + podstawowe produkty",
    staplesWithBasicsDesc:
      "Dodatkowo bazowe produkty ze sklepu (ryż, jajka, makaron, ziemniaki, jogurt) w szacowanych cenach.",
    staplesSummaryBadge: "+ podstawowe produkty",
    backCta: "Wstecz",
    nextCta: "Dalej",
    generateCta: "Wygeneruj plan z gazetki",
    generatingCta: "Generuję plan (Zero Waste)...",
    loginRequiredCta: "Zaloguj się, aby wygenerować plan",
    loginRequiredHint:
      "Plany są zapisywane na Twoim koncie w Supabase i połączone z koszykiem.",
    cancelWizardCta: "Wróć do zapisanych planów",
    errors: {
      unauthorized: "Zaloguj się, aby wygenerować i zapisać plan posiłków.",
      invalidRequest: "Sprawdź wybrane parametry planu i spróbuj ponownie.",
      budgetTooLow:
        "Podany budżet jest zbyt niski dla wybranej liczby dni, osób i trybu. Zwiększ kwotę lub zmniejsz liczbę dni/osób.",
      budgetTooHigh:
        "Podany budżet przekracza dopuszczalny limit dla tego planu (maks. 5 000 zł i 250 zł / os. / dzień).",
      noActiveFlyers:
        "Brak aktywnych gazetek na dziś dla wybranego sklepu. Dodaj i opublikuj gazetkę w panelu /admin/flyers.",
      noMatchingDeals:
        "Po zastosowaniu wykluczeń nie zostały żadne produkty promocyjne. Zmień sklep lub usuń część wykluczeń.",
      tooFewDeals:
        "Po filtrowaniu zostało zbyt mało produktów promocyjnych, aby ułożyć jadłospis. Włącz opcję „Gazetka + podstawowe produkty”, zmniejsz liczbę dni lub przełącz sklep na „Mix”.",
      noHighProteinDeals:
        "Brak produktów wysokobiałkowych (≥ 10 g białka / 100 g) po zastosowaniu Twoich wykluczeń. Zmień tryb, przełącz na Mix albo włącz podstawowe produkty.",
      timeout:
        "Generowanie planu przekroczyło limit czasu serwera (504). Spróbuj ponownie — przy małej gazetce pomóż modelowi, włączając podstawowe produkty lub wybierając mniej dni.",
      rateLimited:
        "Osiągnięto dzienny limit generowania planów (5 planów na 24h). Spróbuj ponownie jutro.",
      aiUnconfigured:
        "Brak konfiguracji GEMINI_API_KEY po stronie serwera. Skontaktuj się z administratorem.",
      aiFailed:
        "Nie udało się wygenerować planu przez Gemini AI. Spróbuj ponownie za chwilę.",
      aiOverloaded:
        "Modele Gemini AI są chwilowo przeciążone (503). Odczekaj kilkanaście sekund i spróbuj ponownie.",
      invalidAiOutput:
        "Model zwrócił nieprawidłowy plan (spoza aktywnej gazetki lub niepełny). Spróbuj wygenerować jeszcze raz.",
      saveFailed:
        "Nie udało się zapisać planu w bazie Supabase. Spróbuj ponownie.",
      generic: "Wystąpił nieoczekiwany błąd podczas generowania planu.",
    },
  },
  planView: {
    newPlanCta: "Nowy plan",
    switcherLabel: "Zapisane plany",
    estimatedReceiptLabel: "Szacowany paragon",
    estimatedSavingsLabel: "Oszczędność z gazetek",
    goToShoppingCta: "Przejdź do Koszyka",
    dayPrefix: "Dzień",
    prepTimeSuffix: "min",
    servingsMacrosHint: "Makro na 1 porcję",
    ingredientsTitle: "Składniki z gazetki",
    pantryBadge: "Baza kuchenna",
    offFlyerStapleBadge: "Poza gazetką (est.)",
    lowDealsWarning:
      "W tej gazetce jest mało produktów — menu może się częściej powtarzać. Spróbuj trybu Mix lub włącz podstawowe produkty.",
    showStepsCta: "Pokaż przepis",
    hideStepsCta: "Ukryj przepis",
    swapMealCta: "Zamień danie",
    swappingMealCta: "Zamieniam...",
    cookTwoDaysCta: "Powtórz jutro",
    cookingTwoDaysCta: "Powtarzam...",
    swappedSuccess: "Danie zostało zamienione, a koszyk i paragon przeliczone.",
    cookTwoDaysSuccessPrefix: "Powtórzono danie na",
    cookTwoDaysSuccessSuffix: "i przeliczono koszyk.",
    swapFailed: "Nie udało się zamienić dania. Spróbuj ponownie za chwilę.",
    swapTimeout:
      "Zamiana dania przekroczyła limit czasu serwera (504). Spróbuj ponownie.",
    swapRateLimited:
      "Osiągnięto dzienny limit zamian dań (15 / 24h). Spróbuj ponownie później.",
    cookTwoDaysFailed: "Nie udało się powtórzyć dania na kolejny dzień.",
    deletePlanCta: "Usuń plan",
    deletingPlanCta: "Usuwanie...",
    deletePlanConfirmTitle:
      "Usunąć ten plan posiłków wraz z powiązanym koszykiem?",
    deletePlanConfirmCta: "Potwierdź usunięcie",
    deletePlanCancelCta: "Anuluj",
    deletePlanFailed: "Nie udało się usunąć planu. Spróbuj ponownie.",
    budgetOverrunNotePrefix: "Szacowany paragon przekracza cel budżetu (",
    budgetOverrunNoteSuffix:
      ") przez zaokrąglanie do pełnych opakowań. Ceny z gazetki mają charakter orientacyjny.",
    disclaimer:
      "Ceny, gramatury opakowań, oszczędności i makroskładniki są wartościami szacunkowymi wyliczonymi z aktualnych gazetek promocyjnych.",
    macroLabels: {
      kcal: "kcal",
      protein: "B",
      fat: "T",
      carbs: "W",
    },
    emptyMealsTitle: "Brak posiłków dla wybranego dnia.",
    favoriteBadge: "Twój faworyt",
    communityHitBadge: "Hit społeczności",
    likeMealAria: "Polub to danie",
    dislikeMealAria: "Nie lubię tego dania",
    feedbackFailed: "Nie udało się zapisać oceny dania. Spróbuj ponownie.",
    feedbackLoginRequired: "Zaloguj się, aby oceniać dania i zapisywać faworytów.",
    sourceBadges: {
      library: "Baza przepisów",
      hybrid: "Hybryda",
      ai: "AI",
    },
    swappedLibrarySuccess:
      "Danie zamienione błyskawicznie z bazy przepisów (0 limitu AI).",
    swapWithAiCta: "Wymyśl nowe (AI)",
  },
  plan: {
    headerEyebrow: "Aktualna gazetka",
    title: "Twój plan z promocji",
    subtitle:
      "Wybierz tryb na ten tydzień — przepisy powstaną wyłącznie z aktywnych okazji w Biedronce i Lidlu.",
    activeFlyersLabel: "Aktywne sklepy",
    flyerCycleHint: "Promocje tygodniowe · Poniedziałek–Sobota",
    modeSectionTitle: "Tryb jadłospisu",
    modeSectionHint: "Ten sam zestaw promocji, inny styl gotowania",
    zeroWasteTitle: "Zero Waste w całych opakowaniach",
    zeroWasteDescription:
      "Każdy kupiony produkt z gazetki wraca w kolejnych posiłkach, żeby nic nie lądowało w koszu.",
    smartSwapTitle: "Smart Swap jednego posiłku",
    smartSwapDescription:
      "Wymiana jednego dania od razu przelicza koszyk w pełnych opakowaniach i szacowany paragon.",
    flyerOnlyRuleTitle: "100% z gazetki + baza kuchenna",
    flyerOnlyRuleDescription:
      "Zero wymyślonych składników. Poza promocjami używamy tylko soli, pieprzu, oleju i wody.",
    emptyStateTitle: "Gotowy na plan z tej gazetki?",
    emptyStateDescription:
      "Fundament aplikacji i baza promocji są gotowe. W kolejnym kroku uruchomimy generator jadłospisów Gemini Flash dla wybranego trybu.",
    generateCta: "Wygeneruj plan dla wybranego trybu",
    loginToSaveCta: "Zaloguj się, aby zapisywać plany",
    comingNextSprintHint:
      "Generator AI (Gemini Flash + Zod) zostanie podpięty do tabeli deals w kolejnym sprincie.",
  },
  shopping: {
    title: "Koszyk zakupowy",
    subtitle: "Lista w całych opakowaniach, pogrupowana według alejek w sklepie.",
    estimatedReceiptLabel: "Szacowany paragon",
    estimatedSavingsLabel: "Oszczędność z gazetek",
    checkoutTotalLabel: "Do zapłaty na kasie (est.)",
    alreadyAtHomeTotalLabel: "Masz już w domu",
    planSavingsLabel: "Oszczędzasz z gazetką",
    switcherLabel: "Lista dla planu",
    boughtProgressLabel: "W koszyku",
    usedInMealsLabel: "Używane w:",
    packagesUnit: "opak.",
    perPackageLabel: "za opak.",
    totalNeededPrefix: "łącznie",
    onePackageLabel: "1 opak.",
    currency: "zł",
    wholePackagesNote:
      "Wszystkie ilości liczymy w pełnych opakowaniach z gazetki (np. 1× 500 g).",
    alreadyAtHomeLabel: "Mam już w domu",
    boughtLabel: "W koszyku",
    emptyTitle: "Twój koszyk jest jeszcze pusty",
    emptyDescription:
      "Gdy wygenerujesz jadłospis w zakładce Plan, tutaj pojawią się produkty promocyjne w całych opakowaniach z podziałem na alejki.",
    goToPlanCta: "Przejdź do Planu",
    loginRequiredTitle: "Zaloguj się, aby zobaczyć koszyk",
    loginRequiredDescription:
      "Twoja lista zakupów w pełnych opakowaniach jest powiązana z zapisanymi planami posiłków.",
    loginCta: "Zaloguj się",
    updateFailed: "Nie udało się zapisać zmiany w koszyku. Spróbuj ponownie.",
    disclaimer:
      "Kwoty są szacunkowe na podstawie aktualnych gazetek oraz cen bazowych produktów poza gazetką.",
    sampleAislesTitle: "Układ alejek w koszyku",
    aisles: {
      produce: "Warzywa i owoce",
      meatAndFish: "Mięso i ryby",
      dairy: "Nabiał i jaja",
      dryGoods: "Produkty sypkie i spiżarnia",
    },
    quickAdd: {
      title: "Promocyjne owoce i dodatki z gazetki",
      subtitle:
        "Dorzuć świeże owoce, przekąski lub inne promocje jednym kliknięciem — nie znikną po Smart Swap.",
      collapseCta: "Zwiń",
      expandCta: "Rozwiń",
      produceTab: "Owoce i warzywa",
      allDealsTab: "Wszystkie promocje",
      searchPlaceholder: "Szukaj promocji (np. kawa, jogurt, banany)...",
      addCta: "+ Dodaj",
      addingCta: "Dodaję...",
      manualBadge: "Dodatek / Przekąska",
      emptyProduce:
        "Wszystkie promocyjne owoce i warzywa z tej gazetki są już w koszyku lub brak ich w aktualnej ofercie.",
      showAllCta: "Pokaż wszystkie promocje",
      emptyAll:
        "Wszystkie aktywne promocje dla tego sklepu są już na Twojej liście zakupów.",
      emptySearch: "Brak promocji pasujących do wpisanego hasła.",
      increaseQtyAria: "Zwiększ liczbę opakowań",
      decreaseQtyAria: "Zmniejsz liczbę opakowań",
      removeItemAria: "Usuń dodatek z listy",
      addFailed: "Nie udało się dodać promocji do koszyka.",
      removeFailed: "Nie udało się usunąć produktu z koszyka.",
      alreadyInList:
        "Ten produkt jest już w Twoim koszyku z planu posiłków.",
      manualOnlyAction:
        "Tę akcję można wykonać tylko dla ręcznie dodanych dodatków.",
      expiredDeal:
        "Ta promocja pochodzi z wygasłej lub nieaktywnej gazetki i nie można jej dodać.",
      manualLimitReached:
        "Osiągnięto limit 30 dodatkowych produktów w jednym planie.",
    },
  },
  profile: {
    title: "Twój profil",
    subtitle: "Sklepy, domyślny tryb i budżet tygodniowy.",
    accountSectionTitle: "Konto",
    signedInAs: "Zalogowano jako",
    guestTitle: "Korzystasz jako gość",
    guestDescription:
      "Zaloguj się przez Google, aby zapisywać plany posiłków i koszyk w chmurze.",
    signInCta: "Zaloguj się",
    signOutCta: "Wyloguj się",
    signingOut: "Wylogowywanie...",
    storesTitle: "Ulubione sklepy",
    storesHint: "Wybierz gazetki, z których mamy budować Twoje menu.",
    defaultModeTitle: "Domyślny tryb",
    householdTitle: "Liczba osób",
    householdUnit: "os.",
    decreaseHouseholdAria: "Zmniejsz liczbę osób",
    increaseHouseholdAria: "Zwiększ liczbę osób",
    budgetTitle: "Budżet tygodniowy (zł)",
    budgetPlaceholder: "np. 200",
    excludedTitle: "Wykluczone składniki",
    excludedHint: "Produkty, których przepisy mają unikać (np. orzechy, laktoza).",
    excludedPlaceholder: "np. laktoza",
    addExclusionAria: "Dodaj wykluczony składnik",
    excludedEmpty: "Brak wykluczeń",
    languageTitle: "Język interfejsu",
    languagePolish: "Polski (PL)",
    languageUkrainian: "Українська (UA)",
    languageUkrainianSoon: "Українська (UA) — aktywny",
    languageSwitchHint:
      "Zmień język interfejsu oraz generowanych przepisów AI (nazwy produktów ze sklepu pozostają po polsku).",
    savePreferencesCta: "Zapisz preferencje",
    savedSuccess: "Preferencje zostały zapisane.",
    savedLocallyHint:
      "Zapisano podgląd preferencji. Pełna synchronizacja z tabelą user_profiles działa po zalogowaniu.",
    invalidBudgetError:
      "Podaj budżet od 15 do 5 000 zł albo zostaw pole puste.",
    invalidExclusionError:
      "Wykluczenie musi mieć 2–35 znaków (tylko litery, cyfry, spacje i myślnik, maks. 12 pozycji).",
    saveFailedError:
      "Nie udało się zapisać preferencji profilu. Spróbuj ponownie.",
    adminSectionTitle: "Panel administratora",
    adminSectionDescription:
      "Dodawaj nowe gazetki Biedronki i Lidla oraz zarządzaj aktywnymi i wygasłymi promocjami.",
    adminFlyersCta: "Gazetki (Admin)",
    feedbackTitle: "Beta — opinie i błędy",
    feedbackDescription:
      "Zauważyłeś błąd lub masz pomysł na ulepszenie GazetkaPlan? Napisz do nas.",
    feedbackCta: "Zgłoś błąd / Opinia",
  },
  auth: {
    backToApp: "Wróć do aplikacji",
    title: "Zaloguj się do GazetkaPlan",
    subtitle:
      "Zapisuj swoje plany posiłków, synchronizuj koszyk zakupowy i korzystaj ze Smart Swap na każdym telefonie.",
    googleCta: "Kontynuuj z Google",
    googleLoading: "Przekierowywanie do Google...",
    dividerOr: "lub przez e-mail",
    emailLabel: "Adres e-mail",
    emailPlaceholder: "twoj@email.pl",
    magicLinkCta: "Wyślij link do logowania",
    magicLinkLoading: "Wysyłanie linku...",
    magicLinkSentTitle: "Sprawdź swoją skrzynkę",
    magicLinkSentDescription:
      "Wysłaliśmy jednorazowy link do logowania (Magic Link). Kliknij go na tym urządzeniu, aby się zalogować.",
    magicLinkSentToLabel: "Link wysłano na adres",
    magicLinkSentArriveHint:
      "Wiadomość powinna dotrzeć w ciągu ok. 1 minuty. Sprawdź też foldery Spam lub Oferty.",
    magicLinkSameBrowserHint:
      "Ważne (szczególnie na iPhone / iOS): otwórz link w tej samej przeglądarce, w której wysłałeś prośbę o logowanie.",
    magicLinkGoogleFallbackHint:
      "E-mail nie dotarł? Zaloguj się od razu jednym kliknięciem przez Google:",
    magicLinkResendCta: "Wyślij link ponownie",
    magicLinkResendWaitPrefix: "Wyślij ponownie za",
    magicLinkSecondsUnit: "s",
    changeEmailCta: "Użyj innego adresu e-mail",
    sendAnotherLink: "Wyślij link na inny adres",
    invalidEmailError: "Podaj poprawny adres e-mail.",
    rateLimitError:
      "Zbyt wiele prób wysłania linku w krótkim czasie. Odczekaj chwilę przed kolejną próbą albo zaloguj się od razu przez Google.",
    browserMismatchError:
      "Link został otwarty w innej przeglądarce niż ta, w której go wysłano (częste w aplikacji Gmail na iOS). Otwórz go w tej samej przeglądarce lub zaloguj się przez Google.",
    linkExpiredError:
      "Link logowania wygasł lub został już użyty (wysłanie nowego linku unieważnia poprzedni). Poproś o nowy link lub zaloguj się przez Google.",
    genericAuthError:
      "Nie udało się rozpocząć logowania. Sprawdź połączenie lub konfigurację Supabase.",
    callbackError:
      "Link logowania wygasł lub jest nieprawidłowy. Spróbuj zalogować się ponownie.",
    supabaseMissingTitle: "Wymagana konfiguracja Supabase",
    supabaseMissingDescription:
      "Dodaj zmienne NEXT_PUBLIC_SUPABASE_URL i NEXT_PUBLIC_SUPABASE_ANON_KEY w pliku .env.local, aby aktywować logowanie Google i Magic Link.",
    footerNote:
      "Logując się, akceptujesz zapis swoich preferencji zakupowych w bazie Supabase (chronionej przez RLS).",
  },
  adminFlyers: {
    pageTitle: "Panel gazetek",
    eyebrow: "Panel administratora",
    title: "Gazetki i parser AI",
    subtitle:
      "Wgraj zdjęcia lub PDF gazetki Biedronki albo Lidla, sprawdź odczytane promocje i opublikuj je do bazy.",
    backToApp: "Wróć do Planu",
    signedInAs: "Admin",
    forbiddenTitle: "Brak dostępu (403)",
    forbiddenDescription:
      "To konto nie znajduje się na liście ADMIN_EMAIL uprawnionej do zarządzania gazetkami.",
    unconfiguredTitle: "Wymagana konfiguracja środowiska",
    unconfiguredDescription:
      "Dodaj zmienne NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, ADMIN_EMAIL, GEMINI_API_KEY oraz SUPABASE_SERVICE_ROLE_KEY w .env.local lub ustawieniach Vercel.",
    quickSources: {
      title: "Szybkie źródła gazetek PDF",
      tip: "Pobierz plik PDF lub skopiuj bezpośredni link .pdf i wgraj / wklej poniżej.",
      officialBadge: "Oficjalne",
      pdfBadge: "PDF",
      activeStoreBadge: "Wybrany",
      collapseCta: "Zwiń",
      expandCta: "Rozwiń",
    },
    uploadCardTitle: "Nowa gazetka",
    uploadCardDescription:
      "Wybierz sklep, zakres dat promocji oraz sposób importu gazetki.",
    storeLabel: "Sklep",
    datePresets: {
      label: "Szybki zakres dat",
      monWed: "Pon–Śr",
      thuSat: "Czw–Sob",
      monSat: "Pon–Sob",
    },
    inputModes: {
      pdfFile: "Plik PDF (cała gazetka)",
      pdfUrl: "Link URL do PDF",
      images: "Zdjęcia (do 4 MB)",
    },
    validFromLabel: "Ważna od",
    validToLabel: "Ważna do",
    pdfFileLabel: "Plik PDF gazetki",
    pdfDropTitle: "Kliknij, aby wybrać całą gazetkę PDF",
    pdfDropHint: "1 plik PDF do 40 MB · bezpośredni upload przez Supabase Storage",
    uploadingPdfCta: "Wysyłanie pliku PDF...",
    pdfUrlLabel: "Bezpośredni link do pliku PDF",
    pdfUrlPlaceholder: "https://.../gazetka.pdf",
    pdfUrlHint:
      "Wklej bezpośredni adres pliku .pdf (strony podglądu z #page=1 zwracają HTML i nie zadziałają).",
    filesLabel: "Zdjęcia stron gazetki (JPG, PNG lub WebP)",
    filesDropTitle: "Kliknij, aby wybrać zdjęcia",
    filesDropHint: "Maksymalnie 5 plików · łącznie do 4 MB",
    removeFileAria: "Usuń plik",
    parseCta: "Analizuj gazetkę przez Gemini AI",
    parsingCta: "Analizowanie gazetki...",
    retryingModelPrefix: "Model",
    retryingFailedMiddle:
      "nie odpowiedział — automatycznie przełączam na zapasowy model",
    retryingSwitchPrefix: "przełączam na",
    retryingTimeoutNotice:
      "Przekroczono limit 60 s — automatycznie powtarzam próbę na modelu zapasowym",
    runningModelStatusPrefix: "Analizuję (próba",
    elapsedSecondsUnit: "s",
    retryReasons: {
      overloaded: "przeciążenie serwera Google (503)",
      rate_limited: "limit zapytań (429)",
      not_found: "model niedostępny (404)",
      timeout: "przekroczono limit czasu (56 s)",
      invalid_output: "niepoprawna odpowiedź JSON",
      error: "błąd modelu",
    },
    attemptLabel: "próba",
    parsedByModelLabel: "Rozpoznano przez",
    addManualRowCta: "Dodaj produkt ręcznie",
    previewTitle: "Podgląd i edycja promocji",
    previewCountSuffix: "poz.",
    disclaimer:
      "Ceny, gramatury i makroskładniki są wartościami szacunkowymi odczytanymi z gazetki — zweryfikuj je przed publikacją.",
    columns: {
      name: "Produkt",
      category: "Kategoria",
      weightG: "Waga (g)",
      promoPrice: "Promo (zł)",
      regularPrice: "Regularna (zł)",
      condition: "Warunek",
      kcal: "Kcal",
      protein: "B",
      fat: "T",
      carbs: "W",
      actions: "Usuń",
    },
    conditionPlaceholder: "np. z kartą, 2+1",
    regularPricePlaceholder: "opcjonalnie",
    removeRowAria: "Usuń wiersz",
    publishCta: "Opublikuj do bazy",
    publishingCta: "Publikowanie...",
    publishSuccessTitle: "Gazetka została opublikowana",
    publishSuccessDescription:
      "Zapisano rekord w tabeli flyers (status: published) oraz pozycje promocyjne w tabeli deals.",
    publishAnotherCta: "Dodaj kolejną gazetkę",
    errors: {
      tooFewFiles: "Wybierz co najmniej 1 plik.",
      tooManyFiles: "Możesz wgrać maksymalnie 5 plików naraz.",
      invalidFileType:
        "Nieobsługiwany typ pliku. Dozwolone są tylko JPG, PNG, WebP i PDF.",
      fileTooLarge: "Plik przekracza maksymalny rozmiar 4 MB.",
      totalTooLarge: "Łączny rozmiar plików nie może przekroczyć 4 MB.",
      invalidPdfFile: "Wybierz poprawny plik PDF (.pdf).",
      pdfTooLarge: "Plik PDF przekracza maksymalny rozmiar 40 MB.",
      invalidPdfUrl:
        "Podaj poprawny, bezpośredni adres HTTPS do pliku PDF (https://...).",
      urlReturnedHtml:
        "Ten link prowadzi do strony HTML (np. przeglądarki #page=1), a nie bezpośrednio do pliku PDF. Pobierz gazetkę jako PDF i wgraj ją w zakładce „Plik PDF”.",
      urlNotPdf: "Podany adres nie zwraca poprawnego pliku PDF.",
      urlBlocked:
        "Ten adres URL został zablokowany ze względów bezpieczeństwa (dozwolone tylko publiczne adresy HTTPS).",
      urlFetchFailed:
        "Nie udało się pobrać pliku PDF z podanego linku. Sprawdź adres lub wgraj plik bezpośrednio.",
      uploadStorageFailed:
        "Nie udało się przesłać pliku PDF do Supabase Storage.",
      invalidDateRange:
        "Data zakończenia promocji nie może być wcześniejsza niż data rozpoczęcia.",
      parseFailed: "Nie udało się odczytać promocji z gazetki.",
      aiOverloaded:
        "Modele Gemini są chwilowo przeciążone (503). Spróbuj ponownie za chwilę lub ręcznie wybierz inny model w zakładce „Użytkownicy i tokeny”.",
      parseTimeout:
        "Analiza pliku PDF przekroczyła limit czasu serwera (504). Spróbuj ponownie lub wgraj mniejszy fragment / zdjęcia wybranych stron.",
      validationFailed:
        "Sprawdź zaznaczone pola: nazwa, kategoria, dodatnia waga i nieujemne ceny/makro są wymagane.",
      publishFailed: "Nie udało się opublikować gazetki do bazy Supabase.",
    },
    list: {
      title: "Opublikowane gazetki",
      subtitle: "Przeglądaj aktualne i wygasłe gazetki w bazie Supabase.",
      empty: "Brak zapisanych gazetek w bazie.",
      statusActive: "Aktywna",
      statusExpired: "Wygasła",
      statusArchived: "Zarchiwizowana",
      statusDraft: "Szkic",
      dealsCountSuffix: "promocji",
      editDatesCta: "Edytuj",
      saveDatesCta: "Zapisz zmiany",
      savingDatesCta: "Zapisywanie...",
      datesUpdatedSuccess: "Zaktualizowano sklep i daty gazetki.",
      updateDatesFailed: "Nie udało się zaktualizować gazetki.",
      storeShort: "Sklep",
      validFromShort: "Od",
      validToShort: "Do",
      deleteCta: "Usuń",
      deletingCta: "Usuwanie...",
      confirmDeleteCta: "Potwierdź usunięcie",
      cancelCta: "Anuluj",
      cleanupExpiredCta: "Usuń wygasłe",
      cleaningExpiredCta: "Czyszczenie...",
      confirmCleanupCta: "Potwierdź czyszczenie",
      deletedSuccess: "Gazetka została usunięta z bazy.",
      archivedNotice:
        "Gazetka była używana na listach zakupów użytkowników, więc została zarchiwizowana zamiast usunięcia.",
      cleanupResultPrefix: "Wyczyszczono wygasłe gazetki",
      cleanupDeletedLabel: "usunięto",
      cleanupArchivedLabel: "zarchiwizowano",
      cleanupNothingToDo: "Brak wygasłych gazetek do wyczyszczenia.",
      deleteFailed: "Nie udało się usunąć gazetki.",
      cleanupFailed: "Nie udało się wyczyścić wygasłych gazetek.",
    },
  },
  adminTabs: {
    flyers: "Gazetki",
    recipes: "Przepisy",
    usage: "Użytkownicy i tokeny",
  },
  adminRecipes: {
    pageTitle: "Moderacja przepisów",
    title: "Baza przepisów",
    subtitle:
      "Moderuj propozycje AI (kandydaci), edytuj katalog startowy PL/UA i śledź oceny użytkowników.",
    newRecipeCta: "Nowy przepis",
    kpiCandidates: "Kandydaci",
    kpiApproved: "Zatwierdzone",
    kpiArchived: "Zarchiwizowane",
    statusTabs: {
      all: "Wszystkie",
      candidate: "Kandydaci",
      approved: "Zatwierdzone",
      archived: "Zarchiwizowane",
    },
    sources: {
      all: "Wszystkie źródła",
      seed: "Seed",
      ai_promoted: "AI kandydat",
      admin: "Admin",
    },
    sorts: {
      newest: "Najnowsze",
      quality_score: "Najwyższa ocena",
      likes: "Najwięcej polubień",
      repeats: "Najczęściej powtarzane",
      swap_outs: "Najczęściej zamieniane",
    },
    cookMethods: {
      pan: "Patelnia",
      oven: "Piekarnik",
      airfryer: "AirFryer",
      pot: "Garnek",
      no_cook: "Bez gotowania",
    },
    roles: {
      main: "Baza / białko",
      carb: "Węglowodany",
      veg: "Warzywa / owoce",
      pantry: "Przyprawy / tłuszcz",
    },
    searchPlaceholder: "Szukaj po tytule PL lub UA...",
    allModes: "Wszystkie tryby",
    allSlots: "Wszystkie posiłki",
    allSources: "Wszystkie źródła",
    editCta: "Edytuj",
    approveCta: "Zatwierdź",
    archiveCta: "Archiwizuj",
    deleteCta: "Usuń",
    confirmDeleteCta: "Potwierdź usunięcie",
    cancelCta: "Anuluj",
    saveCta: "Zapisz zmiany",
    savingCta: "Zapisywanie...",
    createTitle: "Dodaj nowy przepis",
    editTitle: "Edytuj przepis",
    titlePlLabel: "Tytuł (PL)",
    titleUaLabel: "Tytuł (UA)",
    stepsPlLabel: "Kroki przygotowania (PL)",
    stepsUaLabel: "Kroki przygotowania (UA)",
    stepsHint: "Jeden krok w każdej linii (2–4 krótkie kroki).",
    slotsLabel: "Pory posiłków",
    modesLabel: "Tryby diety",
    prepTimeLabel: "Czas przygotowania (min)",
    cookMethodLabel: "Metoda przygotowania",
    allergensLabel: "Alergeny",
    allergensHint: "Rozdzielone przecinkami (np. lactose, gluten, eggs, fish, nuts, soy).",
    ingredientsLabel: "Składniki (na 1 porcję)",
    addIngredientCta: "Dodaj składnik",
    ingredientKeyLabel: "Klucz",
    ingredientNameLabel: "Nazwa przykładowa",
    ingredientAmountLabel: "g",
    ingredientRoleLabel: "Rola",
    ingredientOptionalLabel: "Opcjonalny",
    statusLabel: "Status",
    emptyList: "Brak przepisów spełniających wybrane filtry.",
    loadFailed: "Nie udało się pobrać listy przepisów.",
    saveFailed: "Nie udało się zapisać przepisu.",
    approveFailed:
      "Do zatwierdzenia wymagane są tytuły i kroki w PL oraz UA, pora posiłku i składniki.",
    deleteFailed: "Nie udało się usunąć przepisu.",
    savedSuccess: "Przepis został zapisany.",
    deletedSuccess: "Przepis został usunięty.",
    missingPlTitle: "Brak tytułu PL",
    missingUaTitle: "Brak tytułu UA",
    scoreLabel: "Ocena",
    prevPage: "Poprzednia",
    nextPage: "Następna",
    pageOf: "z",
    minSuffix: "min",
    closeAria: "Zamknij okno edycji",
  },
  adminUsage: {
    pageTitle: "Użytkownicy i tokeny",
    title: "Użytkownicy i tokeny AI",
    subtitle:
      "Monitoruj zużycie darmowego limitu Gemini API (RPD / tokeny) oraz aktywność użytkowników.",
    requestsCardTitle: "Dzisiejsze zapytania (Free API RPD)",
    tokensCardTitle: "Dzisiejsze tokeny (Free API)",
    usedLabel: "Wykorzystano",
    remainingLabel: "Pozostało",
    limitLabel: "Limit",
    estimateNote:
      "Uwaga: pozostały limit jest szacowany na podstawie skonfigurowanych zmiennych GEMINI_FREE_DAILY_REQUEST_LIMIT i GEMINI_FREE_DAILY_TOKEN_LIMIT (strefa czasowa Europe/Warsaw). Rzeczywiste limity projektu sprawdzisz w Google AI Studio.",
    periodLabel: "Okres",
    periods: {
      today: "Dzisiaj",
      "7d": "7 dni",
      "30d": "30 dni",
      all: "Wszystko",
    },
    sortLabel: "Sortowanie",
    sorts: {
      tokens_desc: "Najwięcej tokenów",
      tokens_asc: "Najmniej tokenów",
      requests_desc: "Najwięcej zapytań",
      recent: "Ostatnia aktywność",
    },
    refreshCta: "Odśwież",
    refreshingCta: "Odświeżanie...",
    periodSummaryTitle: "Podsumowanie wybranego okresu",
    totalUsersLabel: "Użytkownicy",
    totalRequestsLabel: "Zapytania",
    totalTokensLabel: "Łącznie tokenów",
    columns: {
      user: "Użytkownik",
      requests: "Zapytania",
      inputTokens: "Tokeny wej.",
      outputTokens: "Tokeny wyj.",
      totalTokens: "Łącznie tokenów",
      lastActive: "Ostatnia aktywność",
    },
    emptyUsers: "Brak zarejestrowanych użytkowników.",
    neverActive: "Brak aktywności",
    loadFailed: "Nie udało się pobrać statystyk zużycia AI.",
    cascades: {
      sectionTitle: "Kaskady modeli AI i przełącznik ręczny",
      sectionSubtitle:
        "Rozdzielone pule RPD bez nakładania się modeli między zadaniami.",
      ptWindowNote:
        "Liczniki RPD modeli zerują się codziennie o 00:00 czasu pacyficznego (America/Los_Angeles).",
      tasks: {
        parse_flyer: {
          title: "Parsowanie PDF / gazetek",
          description: "Dedykowana pula modeli Vision/PDF.",
        },
        generate_plan: {
          title: "Generowanie menu",
          description: "Dedykowana pula modeli planów posiłków.",
        },
        swap_meal: {
          title: "Smart Swap",
          description: "Szybka pula zamian + rezerwa Gemma.",
        },
      },
      badges: {
        auto: "Auto (Kaskada)",
        manualOverride: "Manual Override",
        active: "Aktywny",
        exhausted: "Wyczerpany",
        reserve: "Rezerwa",
      },
      selectorLabel: "Aktywny model",
      autoOption: "Auto (Kaskada)",
      customOption: "Własne ID modelu...",
      customPlaceholder: "np. gemini-3.5-flash",
      applyCustomCta: "Zastosuj",
      savingCta: "Zapisywanie...",
      savedNotice: "Zapisano ustawienie modelu.",
      saveFailed: "Nie udało się zapisać wyboru modelu.",
      rpdSuffix: "RPD",
      poolTotalLabel: "Pula zadania",
      customModelLabel: "Wymuszony model (spoza kaskady)",
      editLimitAria: "Edytuj wykorzystane / limit RPD",
      usedInputLabel: "Użyto",
      limitInputLabel: "Limit RPD",
      saveLimitCta: "Zapisz limit",
      cancelEditCta: "Anuluj",
      resetLimitCta: "Przywróć domyślny",
      customLimitBadge: "Edyt.",
      invalidUsedError: "Podaj liczbę całkowitą od 0 do 1 000 000.",
      invalidLimitError: "Podaj liczbę całkowitą od 1 do 1 000 000.",
      limitSavedNotice: "Zapisano wartości RPD.",
      limitSaveFailed: "Nie udało się zapisać limitu RPD.",
    },
  },
  quota: {
    title: "Dostępne limity (24h)",
    rollingWindowHint:
      "Limity odnawiają się automatycznie w oknie ostatnich 24 godzin.",
    adminUnlimited: "Admin: bez limitu",
    plansShort: "Plany",
    swapsShort: "Zamiany dań",
    windowSuffix: "(24h)",
    plansCardLabel: "Nowe plany",
    swapsCardLabel: "Zamiany dań",
    remainingLabel: "pozostało",
    planLimitReachedHint:
      "Osiągnięto dzienny limit generowania planów (24h). Wróć później lub korzystaj z zapisanych jadłospisów.",
    swapLimitReachedHint:
      "Osiągnięto dzienny limit zamian dań (24h). Przycisk zamiany zostanie odblokowany automatycznie po upływie 24 godzin.",
  },
};
