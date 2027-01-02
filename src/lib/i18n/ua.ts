import type { Dictionary } from "./types";

export const uaDictionary: Dictionary = {
  app: {
    name: "GazetkaPlan",
    tagline: "100% з газеток Biedronka і Lidl",
    description:
      "Планувальник меню Zero Waste, побудований виключно на актуальних акціях із газеток Biedronka та Lidl.",
  },
  nav: {
    plan: "План",
    shopping: "Кошик",
    profile: "Профіль",
    ariaLabel: "Головна навігація",
    adminFlyers: "Газетки (Адмін)",
    adminShort: "Адмін",
  },
  stores: {
    biedronka: "Biedronka",
    lidl: "Lidl",
  },
  storeChoices: {
    biedronka: {
      label: "Biedronka",
      description: "Меню лише з актуальної газетки Biedronka.",
    },
    lidl: {
      label: "Lidl",
      description: "Меню лише з актуальної газетки Lidl.",
    },
    mix: {
      label: "Mix (Biedronka + Lidl)",
      description: "Поєднуємо найкращі акції з обох мереж.",
    },
  },
  modes: {
    high_protein: {
      label: "Високий білок",
      shortDescription: "Максимум білка на порцію з м’яса, риби, яєць і молочки.",
      badge: "30g+ білка",
    },
    airfryer_15m: {
      label: "AirFryer <15 хв",
      shortDescription: "Швидкі страви з аерогрилю або без варіння за 15 хвилин.",
      badge: "<15 хв",
    },
    budget: {
      label: "Бюджет",
      shortDescription: "Найнижчий чек тижня на основі найвигідніших акцій.",
      badge: "Економ",
    },
    student: {
      label: "Студентський",
      shortDescription: "Прості страви, мінімум посуду та швидке приготування.",
      badge: "Просто",
    },
    vege: {
      label: "Веге",
      shortDescription: "Без м’яса та риби — овочі, яйця, сири й крупи.",
      badge: "100% Vege",
    },
    lactose_free: {
      label: "Без лактози",
      shortDescription: "Без молока, вершків та звичайних йогуртів.",
      badge: "Bez laktozy",
    },
  },
  mealTypes: {
    breakfast: "Сніданок",
    lunch: "Обід",
    dinner: "Вечеря",
    snack: "Перекус",
  },
  pantryStaples: {
    salt: "Сіль",
    pepper: "Перець",
    oil: "Олія",
    water: "Вода",
  },
  generator: {
    stepLabel: "Крок",
    stepOf: "з",
    steps: {
      store: {
        title: "Виберіть магазин",
        subtitle: "Звідки беремо акції на цей тиждень?",
      },
      params: {
        title: "Кількість днів і бюджет",
        subtitle: "Налаштуйте план під кількість людей і гаманець.",
      },
      mode: {
        title: "Виберіть режим",
        subtitle: "Ті самі акції, інший стиль приготування.",
      },
      exclusions: {
        title: "Виключення та старт",
        subtitle: "Позначте алергени або інгредієнти, які не любите.",
      },
    },
    activeFlyersBadge: "активні газетки",
    activeDealsBadge: "акцій",
    noActiveFlyersBadge: "немає активної газетки",
    noActiveDealsNextBlocked:
      "У цьому магазині зараз немає жодної активної акції. Виберіть інший магазин або режим Mix.",
    daysLabel: "Кількість днів плану",
    daysSuffix: "днів",
    householdLabel: "Кількість осіб",
    budgetLabel: "Бюджет на весь план (zł)",
    planBudgetLabelPrefix: "Бюджет на весь план",
    budgetPerPersonDayPrefix: "Це приблизно",
    budgetPerPersonDaySuffix: "zł / ос. / день",
    budgetPlaceholder: "напр. 200",
    budgetOptionalHint: "Необов’язково — Gemini спробує вкластися в ліміт.",
    budgetTightWarning:
      "Бюджет стислий — страви будуть простішими й частіше повторюватимуться. Радимо увімкнути базові продукти.",
    budgetComfortableHint: "Реалістичний бюджет для цього плану.",
    budgetWholePackageNote:
      "Фінальний чек може трохи перевищити бюджет через округлення до цілих упаковок (особливо в режимі «Високий білок»).",
    retryGenerateCta: "Спробувати ще раз",
    budgetTooLowErrorPrefix: "Мінімальний реалістичний бюджет для цього плану —",
    budgetTooHighErrorPrefix: "Максимальний допустимий бюджет для цього плану —",
    exclusionsLabel: "Виключені інгредієнти / алергени",
    exclusionsPlaceholder: "напр. горіхи, селера",
    addExclusionAria: "Додати виключення",
    exclusionTooShort: "Введіть щонайменше 2 символи.",
    exclusionTooLong: "Максимум 35 символів для одного виключення.",
    exclusionInvalidChars:
      "Дозволені лише літери, цифри, пробіли та дефіс.",
    exclusionLimitReached: "Можна додати максимум 12 виключень.",
    conflictVegeWarning:
      "Вегетаріанський режим без яєць і молочки сильно звужує вибір — увімкніть «Газетка + базові продукти», якщо меню буде занадто простим.",
    conflictHighProteinWarning:
      "Виключено кілька джерел білка у режимі «Високий білок» — вибір продуктів з газетки може бути обмеженим.",
    quickAllergensLabel: "Швидкий вибір",
    quickAllergens: ["лактоза", "глютен", "горіхи", "риба", "соя", "яйця"],
    summaryTitle: "Підсумок плану",
    staplesSectionTitle: "Набір продуктів",
    staplesOnlyFlyerLabel: "Лише з газетки",
    staplesOnlyFlyerDesc:
      "100% акції з обраної газетки (+ сіль, перець, олія, вода).",
    staplesWithBasicsLabel: "Газетка + базові продукти",
    staplesWithBasicsDesc:
      "Додатково базові продукти з магазину (рис, яйця, макарони, картопля, йогурт) за орієнтовними цінами.",
    staplesSummaryBadge: "+ базові продукти",
    backCta: "Назад",
    nextCta: "Далі",
    generateCta: "Згенерувати план з газетки",
    generatingCta: "Генерую план (Zero Waste)...",
    loginRequiredCta: "Увійдіть, щоб згенерувати план",
    loginRequiredHint:
      "Плани зберігаються у вашому акаунті Supabase та пов’язані з кошиком.",
    cancelWizardCta: "Повернутися до планів",
    errors: {
      unauthorized: "Увійдіть, щоб згенерувати та зберегти план харчування.",
      invalidRequest: "Перевірте вибрані параметри плану та спробуйте знову.",
      budgetTooLow:
        "Вказаний бюджет замалий для обраної кількості днів, осіб і режиму. Збільште суму або зменште кількість днів/осіб.",
      budgetTooHigh:
        "Вказаний бюджет перевищує допустимий ліміт для цього плану (макс. 5 000 zł і 250 zł / ос. / день).",
      noActiveFlyers:
        "Немає активних газеток на сьогодні для обраного магазину. Додайте та опублікуйте газетку в /admin/flyers.",
      noMatchingDeals:
        "Після застосування виключень не залишилося акційних продуктів. Змініть магазин або приберіть частину виключень.",
      tooFewDeals:
        "Після фільтрації залишилося замало акційних продуктів для меню. Увімкніть «Газетка + базові продукти», зменште кількість днів або оберіть «Mix».",
      noHighProteinDeals:
        "Після застосування виключень не залишилося білкових продуктів (≥ 10 г білка / 100 г). Змініть режим, перемкніть на Mix або увімкніть базові продукти.",
      timeout:
        "Генерація плану перевищила ліміт часу сервера (504). Спробуйте ще раз — для малої газетки допоможіть моделі, увімкнувши базові продукти або вибравши менше днів.",
      rateLimited:
        "Досягнуто денний ліміт генерації планів (5 планів на 24 год). Спробуйте завтра.",
      aiUnconfigured:
        "Відсутній GEMINI_API_KEY на сервері. Зверніться до адміністратора.",
      aiFailed:
        "Не вдалося згенерувати план через Gemini AI. Спробуйте за хвилину.",
      aiOverloaded:
        "Моделі Gemini AI тимчасово перевантажені (503). Зачекайте 10–20 секунд і спробуйте ще раз.",
      invalidAiOutput:
        "Модель повернула некоректний план (поза активною газеткою або неповний). Спробуйте згенерувати ще раз.",
      saveFailed:
        "Не вдалося зберегти план у базі Supabase. Спробуйте ще раз.",
      generic: "Сталася неочікувана помилка під час генерації плану.",
    },
  },
  planView: {
    newPlanCta: "Новий план",
    switcherLabel: "Збережені плани",
    estimatedReceiptLabel: "Орієнтовний чек",
    estimatedSavingsLabel: "Економія з газеток",
    goToShoppingCta: "Перейти до Кошика",
    dayPrefix: "День",
    prepTimeSuffix: "хв",
    servingsMacrosHint: "Макро на 1 порцію",
    ingredientsTitle: "Інгредієнти з газетки",
    pantryBadge: "Базова комора",
    offFlyerStapleBadge: "Поза газеткою (оц.)",
    lowDealsWarning:
      "У цій газетці мало продуктів — меню може частіше повторюватися. Спробуйте режим Mix або увімкніть базові продукти.",
    showStepsCta: "Показати рецепт",
    hideStepsCta: "Сховати рецепт",
    swapMealCta: "Замінити страву",
    swappingMealCta: "Замінюю...",
    cookTwoDaysCta: "Повторити завтра",
    cookingTwoDaysCta: "Повторюю...",
    swappedSuccess: "Страву замінено, а кошик і чек перераховано.",
    cookTwoDaysSuccessPrefix: "Страву повторено на",
    cookTwoDaysSuccessSuffix: "та перераховано кошик.",
    swapFailed: "Не вдалося замінити страву. Спробуйте за хвилину.",
    swapTimeout:
      "Заміна страви перевищила ліміт часу сервера (504). Спробуйте ще раз.",
    swapRateLimited:
      "Досягнуто денного ліміту замін страв (15 / 24г). Спробуйте пізніше.",
    cookTwoDaysFailed: "Не вдалося повторити страву на наступний день.",
    deletePlanCta: "Видалити план",
    deletingPlanCta: "Видалення...",
    deletePlanConfirmTitle:
      "Видалити цей план харчування разом із пов’язаним кошиком?",
    deletePlanConfirmCta: "Підтвердити видалення",
    deletePlanCancelCta: "Скасувати",
    deletePlanFailed: "Не вдалося видалити план. Спробуйте ще раз.",
    budgetOverrunNotePrefix: "Орієнтовний чек перевищує цільовий бюджет (",
    budgetOverrunNoteSuffix:
      ") через округлення до цілих упаковок. Ціни з газетки є орієнтовними.",
    disclaimer:
      "Ціни, вага упаковок, економія та макроелементи є орієнтовними та розраховані за актуальними акційними газетками.",
    macroLabels: {
      kcal: "ккал",
      protein: "Б",
      fat: "Ж",
      carbs: "В",
    },
    emptyMealsTitle: "Немає страв для вибраного дня.",
    favoriteBadge: "Твій фаворит",
    communityHitBadge: "Хіт спільноти",
    likeMealAria: "Подобається ця страва",
    dislikeMealAria: "Не подобається ця страва",
    feedbackFailed: "Не вдалося зберегти оцінку страви. Спробуйте ще раз.",
    feedbackLoginRequired: "Увійдіть, щоб оцінювати страви та зберігати фаворитів.",
  },
  plan: {
    headerEyebrow: "Актуальна газетка",
    title: "Ваш план з акцій",
    subtitle:
      "Виберіть режим на цей тиждень — рецепти створюються виключно з активних акцій Biedronka та Lidl.",
    activeFlyersLabel: "Активні магазини",
    flyerCycleHint: "Тижневі акції · Понеділок–Субота",
    modeSectionTitle: "Режим меню",
    modeSectionHint: "Ті самі акції, інший стиль приготування",
    zeroWasteTitle: "Zero Waste у цілих упаковках",
    zeroWasteDescription:
      "Кожен куплений продукт із газетки повертається в наступних стравах, щоб нічого не пропадало.",
    smartSwapTitle: "Smart Swap однієї страви",
    smartSwapDescription:
      "Заміна однієї страви одразу перераховує кошик у цілих упаковках і орієнтовний чек.",
    flyerOnlyRuleTitle: "100% з газетки + базова комора",
    flyerOnlyRuleDescription:
      "Жодних вигаданих інгредієнтів. Поза акціями використовуємо лише сіль, перець, олію та воду.",
    emptyStateTitle: "Готові до плану з цієї газетки?",
    emptyStateDescription:
      "Основа застосунку та база акцій готові. Згенеруйте свій перший план харчування.",
    generateCta: "Згенерувати план для вибраного режиму",
    loginToSaveCta: "Увійдіть, щоб зберігати плани",
    comingNextSprintHint:
      "Генератор AI (Gemini Flash + Zod) підключено до таблиці deals.",
  },
  shopping: {
    title: "Кошик покупок",
    subtitle: "Список у цілих упаковках, згрупований за відділами магазину.",
    estimatedReceiptLabel: "Орієнтовний чек",
    estimatedSavingsLabel: "Економія з газеток",
    checkoutTotalLabel: "До сплати на касі (оц.)",
    alreadyAtHomeTotalLabel: "Вже є вдома",
    planSavingsLabel: "Економите з газеткою",
    switcherLabel: "Список для плану",
    boughtProgressLabel: "У кошику",
    usedInMealsLabel: "Використовується в:",
    packagesUnit: "упак.",
    perPackageLabel: "за упак.",
    totalNeededPrefix: "разом",
    onePackageLabel: "1 упак.",
    currency: "zł",
    wholePackagesNote:
      "Усі кількості рахуємо в цілих упаковках із газетки (напр. 1× 500 g).",
    alreadyAtHomeLabel: "Вже є вдома",
    boughtLabel: "У кошику",
    emptyTitle: "Ваш кошик ще порожній",
    emptyDescription:
      "Коли згенеруєте меню у вкладці План, тут з’являться акційні продукти в цілих упаковках за відділами.",
    goToPlanCta: "Перейти до Плану",
    loginRequiredTitle: "Увійдіть, щоб побачити кошик",
    loginRequiredDescription:
      "Ваш список покупок у цілих упаковках пов’язаний зі збереженими планами харчування.",
    loginCta: "Увійти",
    updateFailed: "Не вдалося зберегти зміну в кошику. Спробуйте ще раз.",
    disclaimer:
      "Суми є орієнтовними на основі актуальних газеток та базових цін продуктів поза газеткою.",
    sampleAislesTitle: "Структура відділів у кошику",
    aisles: {
      produce: "Овочі та фрукти",
      meatAndFish: "М’ясо та риба",
      dairy: "Молочні продукти та яйця",
      dryGoods: "Бакалія та крупи",
    },
    quickAdd: {
      title: "Акційні фрукти та додатки з газетки",
      subtitle:
        "Додайте свіжі фрукти, перекуси або інші акції в 1 клік — вони не зникнуть після Smart Swap.",
      collapseCta: "Згорнути",
      expandCta: "Розгорнути",
      produceTab: "Фрукти та овочі",
      allDealsTab: "Усі акції",
      searchPlaceholder: "Пошук акцій (напр. кава, йогурт, банани)...",
      addCta: "+ Додати",
      addingCta: "Додаю...",
      manualBadge: "Перекус / Додаток",
      emptyProduce:
        "Усі акційні фрукти та овочі з цієї газетки вже у кошику або відсутні в поточній пропозиції.",
      showAllCta: "Показати всі акції",
      emptyAll:
        "Усі активні акції для цього магазину вже є у вашому списку покупок.",
      emptySearch: "Немає акцій за цим пошуковим запитом.",
      increaseQtyAria: "Збільшити кількість упаковок",
      decreaseQtyAria: "Зменшити кількість упаковок",
      removeItemAria: "Видалити додаток зі списку",
      addFailed: "Не вдалося додати акцію до кошика.",
      removeFailed: "Не вдалося видалити товар із кошика.",
      alreadyInList:
        "Цей товар уже є у кошику з вашого плану харчування.",
      manualOnlyAction:
        "Цю дію можна виконати лише для вручну доданих додатків.",
      expiredDeal:
        "Ця акція походить із простроченої або неактивної газетки — додати її не можна.",
      manualLimitReached:
        "Досягнуто ліміт 30 додаткових товарів в одному плані.",
    },
  },
  profile: {
    title: "Ваш профіль",
    subtitle: "Магазини, режим за замовчуванням і тижневий бюджет.",
    accountSectionTitle: "Акаунт",
    signedInAs: "Увійшли як",
    guestTitle: "Ви користуєтесь як гість",
    guestDescription:
      "Увійдіть через Google, щоб зберігати плани та кошик у хмарі.",
    signInCta: "Увійти",
    signOutCta: "Вийти",
    signingOut: "Вихід...",
    storesTitle: "Улюблені магазини",
    storesHint: "Виберіть газетки, з яких будуватимемо ваше меню.",
    defaultModeTitle: "Режим за замовчуванням",
    householdTitle: "Кількість осіб",
    householdUnit: "ос.",
    decreaseHouseholdAria: "Зменшити кількість осіб",
    increaseHouseholdAria: "Збільшити кількість осіб",
    budgetTitle: "Тижневий бюджет (zł)",
    budgetPlaceholder: "напр. 200",
    excludedTitle: "Виключені інгредієнти",
    excludedHint: "Продукти, яких рецепти мають уникати (напр. горіхи, лактоза).",
    excludedPlaceholder: "напр. лактоза",
    addExclusionAria: "Додати виключений інгредієнт",
    excludedEmpty: "Без виключень",
    languageTitle: "Мова інтерфейсу",
    languagePolish: "Polski (PL)",
    languageUkrainian: "Українська (UA)",
    languageUkrainianSoon: "Українська (UA) — активна",
    languageSwitchHint:
      "Змінює мову інтерфейсу та згенерованих рецептів AI (назви товарів із магазину залишаються польською).",
    savePreferencesCta: "Зберегти налаштування",
    savedSuccess: "Налаштування збережено.",
    savedLocallyHint:
      "Збережено локальний попередній перегляд. Повна синхронізація з user_profiles працює після входу.",
    invalidBudgetError:
      "Вкажіть бюджет від 15 до 5 000 zł або залиште поле порожнім.",
    invalidExclusionError:
      "Виключення має містити 2–35 символів (лише літери, цифри, пробіли та дефіс, макс. 12 позицій).",
    saveFailedError:
      "Не вдалося зберегти налаштування профілю. Спробуйте ще раз.",
    adminSectionTitle: "Панель адміністратора",
    adminSectionDescription:
      "Додавайте нові газетки Biedronka та Lidl і керуйте активними та простроченими акціями.",
    adminFlyersCta: "Газетки (Адмін)",
    feedbackTitle: "Бета — відгуки та баги",
    feedbackDescription:
      "Помітили помилку або маєте ідею для GazetkaPlan? Напишіть нам.",
    feedbackCta: "Повідомити про баг / Відгук",
  },
  auth: {
    backToApp: "Назад до застосунку",
    title: "Увійдіть до GazetkaPlan",
    subtitle:
      "Зберігайте плани харчування, синхронізуйте кошик і користуйтеся Smart Swap на будь-якому телефоні.",
    googleCta: "Увійти через Google",
    googleLoading: "Перенаправлення до Google...",
    dividerOr: "або через e-mail",
    emailLabel: "Адреса e-mail",
    emailPlaceholder: "vash@email.com",
    magicLinkCta: "Надіслати посилання для входу",
    magicLinkLoading: "Надсилання посилання...",
    magicLinkSentTitle: "Перевірте пошту",
    magicLinkSentDescription:
      "Ми надіслали одноразове посилання для входу (Magic Link). Натисніть його на цьому пристрої, щоб увійти.",
    magicLinkSentToLabel: "Посилання надіслано на адресу",
    magicLinkSentArriveHint:
      "Лист має прийти протягом ~1 хвилини. Перевірте також папки Спам або Промоакції.",
    magicLinkSameBrowserHint:
      "Важливо (особливо на iPhone / iOS): відкрийте посилання в тому самому браузері, з якого надсилали запит.",
    magicLinkGoogleFallbackHint:
      "Лист не прийшов? Увійдіть миттєво в один клік через Google:",
    magicLinkResendCta: "Надіслати посилання ще раз",
    magicLinkResendWaitPrefix: "Надіслати повторно через",
    magicLinkSecondsUnit: "с",
    changeEmailCta: "Використати інший e-mail",
    sendAnotherLink: "Надіслати на іншу адресу",
    invalidEmailError: "Введіть коректну адресу e-mail.",
    rateLimitError:
      "Забагато спроб надіслати посилання за короткий час. Зачекайте трохи перед наступною спробою або увійдіть миттєво через Google.",
    browserMismatchError:
      "Посилання відкрито в іншому браузері, ніж той, у якому його запитали (часто в Gmail на iOS). Відкрийте його в тому самому браузері або увійдіть через Google.",
    linkExpiredError:
      "Посилання для входу застаріло або вже використане (нове посилання робить попереднє недійсним). Запросіть нове або увійдіть через Google.",
    genericAuthError:
      "Не вдалося розпочати вхід. Перевірте з’єднання або налаштування Supabase.",
    callbackError:
      "Посилання для входу застаріло або недійсне. Спробуйте увійти ще раз.",
    supabaseMissingTitle: "Потрібне налаштування Supabase",
    supabaseMissingDescription:
      "Додайте змінні NEXT_PUBLIC_SUPABASE_URL і NEXT_PUBLIC_SUPABASE_ANON_KEY у .env.local, щоб активувати вхід через Google та Magic Link.",
    footerNote:
      "Входячи, ви погоджуєтесь на збереження налаштувань покупок у базі Supabase (захищеній RLS).",
  },
  adminFlyers: {
    pageTitle: "Панель газеток",
    eyebrow: "Панель адміністратора",
    title: "Газетки та AI-парсер",
    subtitle:
      "Завантажте фото або PDF газетки Biedronka чи Lidl, перевірте акції та опублікуйте в базу.",
    backToApp: "Назад до Плану",
    signedInAs: "Адмін",
    forbiddenTitle: "Немає доступу (403)",
    forbiddenDescription:
      "Цей акаунт не входить до списку ADMIN_EMAIL для керування газетками.",
    unconfiguredTitle: "Потрібне налаштування середовища",
    unconfiguredDescription:
      "Додайте змінні NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, ADMIN_EMAIL, GEMINI_API_KEY і SUPABASE_SERVICE_ROLE_KEY у .env.local або Vercel.",
    quickSources: {
      title: "Швидкі джерела газеток PDF",
      tip: "Завантажте файл PDF або скопіюйте пряме посилання .pdf і перетягніть / вставте нижче.",
      officialBadge: "Офіційні",
      pdfBadge: "PDF",
      activeStoreBadge: "Обрано",
      collapseCta: "Згорнути",
      expandCta: "Розгорнути",
    },
    uploadCardTitle: "Нова газетка",
    uploadCardDescription:
      "Виберіть магазин, дати дії акцій і спосіб імпорту газетки.",
    storeLabel: "Магазин",
    datePresets: {
      label: "Швидкий діапазон дат",
      monWed: "Пн–Ср",
      thuSat: "Чт–Сб",
      monSat: "Пн–Сб",
    },
    inputModes: {
      pdfFile: "Файл PDF (уся газетка)",
      pdfUrl: "Посилання URL на PDF",
      images: "Фото (до 4 MB)",
    },
    validFromLabel: "Діє з",
    validToLabel: "Діє до",
    pdfFileLabel: "Файл PDF газетки",
    pdfDropTitle: "Натисніть, щоб вибрати весь PDF газетки",
    pdfDropHint: "1 файл PDF до 40 MB · пряме завантаження через Supabase Storage",
    uploadingPdfCta: "Завантаження PDF...",
    pdfUrlLabel: "Пряме посилання на PDF",
    pdfUrlPlaceholder: "https://.../gazetka.pdf",
    pdfUrlHint:
      "Вставте пряме посилання на .pdf (сторінки перегляду з #page=1 повертають HTML).",
    filesLabel: "Фото сторінок газетки (JPG, PNG або WebP)",
    filesDropTitle: "Натисніть, щоб вибрати фото",
    filesDropHint: "Максимум 5 файлів · разом до 4 MB",
    removeFileAria: "Видалити файл",
    parseCta: "Аналізувати газетку через Gemini AI",
    parsingCta: "Аналізую газетку...",
    retryingModelPrefix: "Модель",
    retryingFailedMiddle:
      "не відповіла — автоматично перемикаю на запасну модель",
    retryingSwitchPrefix: "перемикаю на",
    retryingTimeoutNotice:
      "Перевищено ліміт 60 с — автоматично повторюю спробу на запасній моделі",
    runningModelStatusPrefix: "Аналізую (спроба",
    elapsedSecondsUnit: "с",
    retryReasons: {
      overloaded: "перевантаження сервера Google (503)",
      rate_limited: "ліміт запитів (429)",
      not_found: "модель недоступна (404)",
      timeout: "таймаут очікування (56 с)",
      invalid_output: "некоректна відповідь JSON",
      error: "помилка моделі",
    },
    attemptLabel: "спроба",
    parsedByModelLabel: "Розпізнано через",
    addManualRowCta: "Додати продукт вручну",
    previewTitle: "Попередній перегляд і редагування",
    previewCountSuffix: "поз.",
    disclaimer:
      "Ціни, вага та макроелементи орієнтовні — перевірте їх перед публікацією.",
    columns: {
      name: "Продукт",
      category: "Категорія",
      weightG: "Вага (г)",
      promoPrice: "Акція (zł)",
      regularPrice: "Звичайна (zł)",
      condition: "Умова",
      kcal: "Ккал",
      protein: "Б",
      fat: "Ж",
      carbs: "В",
      actions: "Дії",
    },
    conditionPlaceholder: "напр. з картою, 2+1",
    regularPricePlaceholder: "необов’язково",
    removeRowAria: "Видалити рядок",
    publishCta: "Опублікувати в базу",
    publishingCta: "Публікую...",
    publishSuccessTitle: "Газетку опубліковано",
    publishSuccessDescription:
      "Збережено запис у таблиці flyers (status: published) та позиції в таблиці deals.",
    publishAnotherCta: "Додати ще одну газетку",
    errors: {
      tooFewFiles: "Виберіть щонайменше 1 файл.",
      tooManyFiles: "Можна завантажити максимум 5 файлів одночасно.",
      invalidFileType:
        "Непідтримуваний тип файлу. Дозволено лише JPG, PNG, WebP і PDF.",
      fileTooLarge: "Файл перевищує 4 MB.",
      totalTooLarge: "Загальний розмір файлів не може перевищувати 4 MB.",
      invalidPdfFile: "Виберіть коректний файл PDF (.pdf).",
      pdfTooLarge: "Файл PDF перевищує 40 MB.",
      invalidPdfUrl:
        "Вкажіть коректне пряме HTTPS-посилання на PDF (https://...).",
      urlReturnedHtml:
        "Це посилання веде на HTML-сторінку (напр. #page=1), а не прямо на PDF. Завантажте газетку у вкладці «Файл PDF».",
      urlNotPdf: "За посиланням немає коректного PDF-файлу.",
      urlBlocked:
        "Цей URL заблоковано з міркувань безпеки (дозволено лише публічні HTTPS).",
      urlFetchFailed:
        "Не вдалося завантажити PDF за посиланням. Перевірте адресу або завантажте файл напряму.",
      uploadStorageFailed:
        "Не вдалося завантажити PDF у Supabase Storage.",
      invalidDateRange:
        "Дата завершення акції не може бути раніше дати початку.",
      parseFailed: "Не вдалося розпізнати акції з газетки.",
      aiOverloaded:
        "Моделі Gemini тимчасово перевантажені (503). Спробуйте за хвилину або вручну виберіть іншу модель у вкладці «Користувачі та токени».",
      parseTimeout:
        "Аналіз PDF перевищив ліміт часу сервера (504). Спробуйте ще раз або завантажте менший фрагмент / фото потрібних сторінок.",
      validationFailed:
        "Перевірте поля: назва, категорія, додатна вага та невід’ємні ціни/макро обов’язкові.",
      publishFailed: "Не вдалося опублікувати газетку в Supabase.",
    },
    list: {
      title: "Опубліковані газетки",
      subtitle: "Переглядайте активні та прострочені газетки в Supabase.",
      empty: "У базі ще немає збережених газеток.",
      statusActive: "Активна",
      statusExpired: "Прострочена",
      statusArchived: "Архівна",
      statusDraft: "Чернетка",
      dealsCountSuffix: "акцій",
      editDatesCta: "Редагувати",
      saveDatesCta: "Зберегти зміни",
      savingDatesCta: "Збереження...",
      datesUpdatedSuccess: "Оновлено магазин і дати газетки.",
      updateDatesFailed: "Не вдалося оновити газетку.",
      storeShort: "Магазин",
      validFromShort: "Від",
      validToShort: "До",
      deleteCta: "Видалити",
      deletingCta: "Видалення...",
      confirmDeleteCta: "Підтвердити видалення",
      cancelCta: "Скасувати",
      cleanupExpiredCta: "Видалити прострочені",
      cleaningExpiredCta: "Очищення...",
      confirmCleanupCta: "Підтвердити очищення",
      deletedSuccess: "Газетку видалено з бази.",
      archivedNotice:
        "Газетка використовується у списках покупок користувачів, тому її архівовано замість видалення.",
      cleanupResultPrefix: "Очищено прострочені газетки",
      cleanupDeletedLabel: "видалено",
      cleanupArchivedLabel: "архівовано",
      cleanupNothingToDo: "Немає прострочених газеток для очищення.",
      deleteFailed: "Не вдалося видалити газетку.",
      cleanupFailed: "Не вдалося очистити прострочені газетки.",
    },
  },
  adminTabs: {
    flyers: "Газетки",
    usage: "Користувачі та токени",
  },
  adminUsage: {
    pageTitle: "Користувачі та токени",
    title: "Користувачі та токени AI",
    subtitle:
      "Відстежуйте використання безкоштовного ліміту Gemini API (RPD / токени) та активність користувачів.",
    requestsCardTitle: "Сьогоднішні запити (Free API RPD)",
    tokensCardTitle: "Сьогоднішні токени (Free API)",
    usedLabel: "Використано",
    remainingLabel: "Залишилось",
    limitLabel: "Ліміт",
    estimateNote:
      "Примітка: залишок ліміту оцінюється за змінними GEMINI_FREE_DAILY_REQUEST_LIMIT і GEMINI_FREE_DAILY_TOKEN_LIMIT (Europe/Warsaw).",
    periodLabel: "Період",
    periods: {
      today: "Сьогодні",
      "7d": "7 днів",
      "30d": "30 днів",
      all: "Усе",
    },
    sortLabel: "Сортування",
    sorts: {
      tokens_desc: "Найбільше токенів",
      tokens_asc: "Найменше токенів",
      requests_desc: "Найбільше запитів",
      recent: "Остання активність",
    },
    refreshCta: "Оновити",
    refreshingCta: "Оновлення...",
    periodSummaryTitle: "Підсумок за період",
    totalUsersLabel: "Користувачі",
    totalRequestsLabel: "Запити",
    totalTokensLabel: "Разом токенів",
    columns: {
      user: "Користувач",
      requests: "Запити",
      inputTokens: "Вх. токени",
      outputTokens: "Вих. токени",
      totalTokens: "Разом токенів",
      lastActive: "Остання активність",
    },
    emptyUsers: "Немає зареєстрованих користувачів.",
    neverActive: "Без активності",
    loadFailed: "Не вдалося завантажити статистику AI.",
    cascades: {
      sectionTitle: "Каскади моделей AI і ручний перемикач",
      sectionSubtitle:
        "Розділені пули RPD без перетину моделей між завданнями.",
      ptWindowNote:
        "Лічильники RPD моделей скидаються щодня о 00:00 за тихоокеанським часом (America/Los_Angeles).",
      tasks: {
        parse_flyer: {
          title: "Парсинг PDF / газеток",
          description: "Окремий пул моделей Vision/PDF.",
        },
        generate_plan: {
          title: "Генерація меню",
          description: "Окремий пул моделей планів харчування.",
        },
        swap_meal: {
          title: "Smart Swap",
          description: "Швидкий пул замін + резерв Gemma.",
        },
      },
      badges: {
        auto: "Auto (Каскад)",
        manualOverride: "Manual Override",
        active: "Активна",
        exhausted: "Вичерпано",
        reserve: "Резерв",
      },
      selectorLabel: "Активна модель",
      autoOption: "Auto (Каскад)",
      customOption: "Власне ID моделі...",
      customPlaceholder: "напр. gemini-3.5-flash",
      applyCustomCta: "Застосувати",
      savingCta: "Збереження...",
      savedNotice: "Налаштування моделі збережено.",
      saveFailed: "Не вдалося зберегти вибір моделі.",
      rpdSuffix: "RPD",
      poolTotalLabel: "Пул завдання",
      customModelLabel: "Примусова модель (поза каскадом)",
      editLimitAria: "Змінити використані / ліміт RPD",
      usedInputLabel: "Використано",
      limitInputLabel: "Ліміт RPD",
      saveLimitCta: "Зберегти ліміт",
      cancelEditCta: "Скасувати",
      resetLimitCta: "Скинути до типового",
      customLimitBadge: "Змінено",
      invalidUsedError: "Введіть ціле число від 0 до 1 000 000.",
      invalidLimitError: "Введіть ціле число від 1 до 1 000 000.",
      limitSavedNotice: "Значення RPD збережено.",
      limitSaveFailed: "Не вдалося зберегти ліміт RPD.",
    },
  },
  quota: {
    title: "Доступні ліміти (24г)",
    rollingWindowHint:
      "Ліміти оновлюються автоматично в межах останніх 24 годин.",
    adminUnlimited: "Адмін: без ліміту",
    plansShort: "Плани",
    swapsShort: "Заміни страв",
    windowSuffix: "(24г)",
    plansCardLabel: "Нові плани",
    swapsCardLabel: "Заміни страв",
    remainingLabel: "залишилось",
    planLimitReachedHint:
      "Досягнуто денного ліміту генерації планів (24г). Поверніться пізніше або користуйтеся збереженими планами.",
    swapLimitReachedHint:
      "Досягнуто денного ліміту замін страв (24г). Кнопка заміни розблокується автоматично через 24 години.",
  },
};
