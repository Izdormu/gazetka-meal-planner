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
  },
  stores: {
    biedronka: "Biedronka",
    lidl: "Lidl",
  },
  modes: {
    high_protein: {
      label: "Wysokie Białko",
      shortDescription: "Maksimum białka z aktualnych promocji na mięso, nabiał i strączki.",
      badge: "Białko+",
    },
    airfryer_15min: {
      label: "AirFryer <15 min",
      shortDescription: "Szybkie dania z frytkownicy beztłuszczowej w kwadrans.",
      badge: "<15 min",
    },
    budget: {
      label: "Budżetowy",
      shortDescription: "Najniższy koszt porcji z pełnym wykorzystaniem promocji tygodniowych.",
      badge: "Najtaniej",
    },
    student: {
      label: "Studencki",
      shortDescription: "Minimum sprzętu, proste kroki i niski rachunek przy kasie.",
      badge: "Prosto",
    },
    vegetarian: {
      label: "Wegetariański",
      shortDescription: "Bezmięsne posiłki wyłącznie z warzyw, nabiału i kasz z gazetki.",
      badge: "Vege",
    },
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
    currency: "zł",
    wholePackagesNote:
      "Wszystkie ilości liczymy w pełnych opakowaniach z gazetki (np. 1× 500 g).",
    alreadyAtHomeLabel: "Mam już w domu",
    boughtLabel: "W koszyku",
    emptyTitle: "Twój koszyk jest jeszcze pusty",
    emptyDescription:
      "Gdy wygenerujesz jadłospis w zakładce Plan, tutaj pojawią się produkty promocyjne w całych opakowaniach z podziałem na alejki.",
    goToPlanCta: "Przejdź do Planu",
    sampleAislesTitle: "Układ alejek w koszyku",
    aisles: {
      produce: "Warzywa i owoce",
      meatAndFish: "Mięso i ryby",
      dairy: "Nabiał i jaja",
      dryGoods: "Produkty sypkie i spiżarnia",
    },
  },
  profile: {
    title: "Twój profil",
    subtitle: "Sklepy, domyślny tryb i budżet tygodniowy.",
    accountSectionTitle: "Konto",
    signedInAs: "Zalogowano jako",
    guestTitle: "Korzystasz jako gość",
    guestDescription:
      "Zaloguj się przez Google lub Magic Link, aby zapisywać plany posiłków i koszyk w chmurze.",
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
    languageUkrainianSoon: "Українська (UA) — wkrótce",
    savePreferencesCta: "Zapisz preferencje",
    savedSuccess: "Preferencje zostały zapisane.",
    savedLocallyHint:
      "Zapisano podgląd preferencji. Pełna synchronizacja z tabelą user_profiles działa po zalogowaniu.",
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
    sendAnotherLink: "Wyślij link na inny adres",
    invalidEmailError: "Podaj poprawny adres e-mail.",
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
    uploadCardTitle: "Nowa gazetka",
    uploadCardDescription:
      "Wybierz sklep, zakres dat promocji i wgraj od 1 do 5 plików.",
    storeLabel: "Sklep",
    validFromLabel: "Ważna od",
    validToLabel: "Ważna do",
    filesLabel: "Strony gazetki (JPG, PNG, WebP lub PDF)",
    filesDropTitle: "Kliknij, aby wybrać pliki gazetki",
    filesDropHint: "Maksymalnie 5 plików · łącznie do 4 MB",
    removeFileAria: "Usuń plik",
    parseCta: "Analizuj gazetkę przez Gemini AI",
    parsingCta: "Analizowanie gazetki...",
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
      tooFewFiles: "Wybierz co najmniej 1 plik (obraz lub PDF).",
      tooManyFiles: "Możesz wgrać maksymalnie 5 plików naraz.",
      invalidFileType:
        "Nieobsługiwany typ pliku. Dozwolone są tylko JPG, PNG, WebP i PDF.",
      fileTooLarge: "Plik przekracza maksymalny rozmiar 4 MB.",
      totalTooLarge: "Łączny rozmiar plików nie może przekroczyć 4 MB.",
      invalidDateRange:
        "Data zakończenia promocji nie może być wcześniejsza niż data rozpoczęcia.",
      parseFailed: "Nie udało się odczytać promocji z gazetki.",
      validationFailed:
        "Sprawdź zaznaczone pola: nazwa, kategoria, dodatnia waga i nieujemne ceny/makro są wymagane.",
      publishFailed: "Nie udało się opublikować gazetki do bazy Supabase.",
    },
  },
};
