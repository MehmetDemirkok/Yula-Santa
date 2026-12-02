# AGENTS.md

YulaSanta (yulasanta.com): Next.js 16 App Router + TypeScript, Tailwind v4, next-intl.
Full architecture notes live in `CLAUDE.md`; design tokens in `design.md` — read those before large changes.

## Commands

- `npm run dev` (localhost only; `-H 127.0.0.1` makes the locale rewrite loop with a 307) / `npm run dev:lan` (all interfaces; unset `ADMIN_DEV_BYPASS` first) / `npm run build` / `npm start`
- `npm run lint` — eslint flat config. No standalone typecheck; `next build` type-checks.
- `npm test` — `tsx --test tests/**/*.test.ts`, using Node's built-in `node:test` + `node:assert` (not Jest/Vitest).
- Single file: `npx tsx --test tests/secret-santa/secret-santa.test.ts`
- `npm run i18n:check` — verifies every `messages/*.json` matches `tr.json`; exits 1 on mismatch. `--fix` is report-only (logs, never exits 1).
- `npm run i18n:sync` alone **fails** (no locale arg). Use `npx tsx scripts/generate-translations.ts <locale|all> --sync` (needs `OPENAI_API_KEY`).
- `npm run indexnow` — posts URLs to IndexNow (Bing/Yandex/Seznam/Naver). No arg = all sitemap URLs; `-- --secret-santa` or `-- --url <path>` to scope it; `-- --dry-run` prints the payload. Run **after** deploy: key file `public/<key>.txt` must be live. Does not affect Google (use sitemap + GSC there).
- `npm run theme:on` / `theme:off` — sets `THEME_OVERRIDE` (`"on"`/`"off"`) in `components/NewYearTheme/config.ts` via sed. Seasonal theme is normally date-driven (`isNewYearThemeActive`: Nov 30 → Jan 10); `THEME_OVERRIDE !== "auto"` suspends that automation until `THEME_AUTOMATION_RESUME` (currently 1 Jun 2027). To hand control back to the calendar, set it to `"auto"`.

## Gotchas

- Locale routing: pages live under `app/[locale]/`. `tr` (default) has **no** URL prefix (`localePrefix: 'as-needed'`), others are `/en/...`. `middleware.ts` disables Accept-Language redirects. Build links with `lib/localePath.ts`, never hand-roll `/tr/...`.
- i18n source of truth is `messages/tr.json`. Add keys there first, then run `i18n:check`.
- Two i18n APIs coexist: new pages use next-intl `useTranslations()` directly; `lib/i18n/LanguageContext.tsx` is a legacy `useLanguage()` wrapper still used by `LanguageSelector`, `CookieConsent`, `RaffleBoard`, and the `result`/`raffle`/`youtube`/`tiktok` client pages. `lib/i18n/translations.ts` holds only locale constants/types, not strings.
- `README.md` is the short public overview: features, commands, env variables, and AdSense setup. For architecture details, use `CLAUDE.md` and the code.
- SEO pattern: each route folder = server `page.tsx` (metadata) + client `*Client.tsx`. Keep that split.
- `@/*` path alias maps to the repo root.
- Turkish-slug → English path redirects are hardcoded in `next.config.ts`.
- `components/Navbar.tsx` measures hidden copies of its desktop links and switches between full, compact (no icons) and hamburger layouts, because label widths vary by locale. Update the hidden copies when adding a link.

## Retired TikTok giveaway

- The TikTok giveaway, its Chrome extension and the Apify follower check were removed in November 2026; don't bring them back without the owner's decision. `/tiktok/*` and `/tiktok-cekilis` redirect to `/raffle` (`next.config.ts`).
- `/verify/[id]` still reads past extension results, read-only, via `lib/verify/archive.ts` (server-only). `tiktok`/`tiktok_extension` stay in analytics `TOOLS`, `HISTORY_TOOLS` and `PUBLIC_DRAW_TOOLS` for old data.
- Apply `lib/rateLimit.ts` (in-memory, per-instance; limits in its `MAX_REQUESTS` map) in new API routes, like existing `app/api/youtube/*`.

## Secret Santa

- `lib/secretSanta/` holds the draw (with "must not draw each other" rules), personal links and storage. Personal links are `/s#<token>`: the match is in the URL fragment, never sent to the server, not encrypted. Gift ideas send only the hint and budget, never names. Also: group rules, printable fold-over cards (5 per A4; print rules in `app/globals.css`), and audience landing pages rendered by `components/secretSanta/SantaLandingPage.tsx`: `/secret-santa/classroom` (12 locales, `lib/classroomSeoCopy.ts`) plus `/secret-santa/office` and `/secret-santa/university` (tr, en, ru, `lib/officeUniversitySeoCopy.ts`, `dynamicParams = false`). `/secret-santa/what-is` (tr, en, ru; `lib/whatIsSecretSantaCopy.ts`) is an explainer. Their locale list is `LANDING_LOCALES` in `lib/secretSanta/landingLocales.ts`. `components/secretSanta/SantaLandingSections.tsx` adds steps, audiences, features and privacy under the tool (tr, en, ru). After the reveal, `/s` shows `StartOwnDrawCard` (tracked `cta_click`). Turkish slugs such as `/ofis-yilbasi-cekilisi` redirect in `next.config.ts`. Keep `lib/secretSantaSeoCopy.ts`, these copy files and `lib/legal/privacyNotice.ts` in line with this.

## Plaka Avcısı (plate quiz game)

- Routes: `/oyun/plaka-avcisi` (+ `/liderlik`); tool card on `/tools`; sitemap entry; `/plaka-avcisi` redirects to the game.
- Data/UI: `lib/plaka/cities.ts` (81 provinces), `lib/plaka/game.ts` (modes, scoring), `components/plaka/` (client screens). UI copy is Turkish by design.
- Server-only: `lib/plaka/store.ts` (Neon tables `plaka_*`, scoring, leaderboard, achievements), `lib/plaka/player.ts` (Google hash / signed guest cookie), `lib/plaka/questions.ts`. Points and answers are validated server-side via `app/api/plaka/*`; add new API routes to the `MAX_REQUESTS` map in `lib/rateLimit.ts`.
- Rounds: standard and daily rounds are 20 questions (`STANDARD_QUESTION_COUNT`, `DAILY_QUESTION_COUNT`). A level uses all of its own tier before borrowing from the nearest (`zor` has only 18 cities). Timed runs are enforced on the server.
- Tests: `npx tsx --test tests/plaka/plaka-game.test.ts` (pure logic, no DB).

## Other

- Dice table (`/tools/dice`): values come from `secureRandomInt`; `components/dice/DiceEngine.ts` (three.js + cannon-es, dynamically imported) simulates the throw, then turns each die's faces (`lib/dice/diceMath.ts`, tested) so the chosen value lands on top. Rendering is on demand; sound is off by default.
- Coin flip (`/tools/coin-flip`): the face comes from `secureRandomInt(2)`; `components/coin/CoinEngine.ts` (three.js only, dynamically imported) plays an analytic toss planned to land on it (`lib/coin/coinMath.ts`, tested) and reads the face back from the mesh. Faces are procedural relief maps (`coinFaces.ts`); rendering is on demand; sound is off by default; the session history and stats are not stored.
- Auth (`auth.ts`): Auth.js v5, JWT sessions, Google plus e-mail + password. Password accounts are in `auth_users` (`lib/auth/userStore.ts`); their e-mails are unverified, so admin, analytics and Plaka identity key them by `accountId` (`lib/auth/accountKey.ts`) unless a Google user set the password at `/account` (`emailProven`). E-mail verification and password reset go through Resend (`lib/email/`, `lib/auth/accountEmails.ts`, `RESEND_API_KEY`); a proven address sets `emailProven` but never admin. `/account` (`components/auth/AccountClient.tsx`) has profile, password, saved draw history, Plaka report card, this-device draws, admin link and self-serve deletion (`DELETE /api/auth/account`). The session is read client-side (`SessionProvider` in `ClientLayout`); the navbar's `components/auth/AccountMenu.tsx` shows log in / avatar, `/login` and `/register` use `components/auth/AuthPanel.tsx`, and return paths pass through `safeRedirect` (`lib/auth/redirect.ts`).
- Saved draw history (`lib/drawHistory/`): signed-in users press `SaveDrawButton` (`components/drawHistory/`) under a result to store it in `user_draws` (owner = SHA-256 of `accountKey`, no e-mail); `/account/draws` lists, opens, deletes them and can reopen a Secret Santa draw on the device. Guests are never saved: their button parks the result in localStorage (`yulasanta_pending_draw_v1`, 2 h) and `/account/draws` saves it after sign-in. API: `app/api/draws` (+ `[id]`), rate limits `draws-list`/`draws-save`/`draws-delete`; `cleanDrawRecord` in `lib/drawHistory/types.ts` validates every save; 200 draws per account; account deletion clears them. A new tool that should be saveable needs a `HISTORY_TOOLS` entry, a `tools.*` label in `drawHistory` and a `SaveDrawButton`.
- Feedback (`lib/feedback/`, `components/feedback/`): `useDrawFeedback(tool)` puts one multiple-choice question between a finished draw and its result in raffle, YouTube, Secret Santa, wheel, team generator and short straw. Every option also reveals the result and "skip" is always there; the result is fixed before `run()`. `lib/feedback/schedule.ts` (pure, tested) asks from the first draw and on every draw while questions remain (a 1-day pause after three skips in a row), each question once, so at most five times per browser; state in `yulasanta_feedback_v1`. Answers go to `POST /api/feedback` (rate limits `feedback`, `feedback-mail`) into `feedback_responses` (no visitor id/IP/e-mail, 12 months), never into analytics; written notes are mailed via Resend to `FEEDBACK_EMAIL` or the first `ADMIN_EMAILS`. The footer's "send a suggestion" opens the text-only form (`SuggestionHost`). Admin tab **Geri bildirim** (`components/admin/FeedbackView.tsx`, with `FeedbackTable.tsx`: every answer as a row, filters, search, CSV). The mail is `lib/feedback/emailTemplate.ts`. Question/option ids are in `lib/feedback/questions.ts`, Turkish admin labels in `labels.ts`, words in `feedback.*` in every locale; keep `/privacy` in step.
- Secrets live in `.env.local` (gitignored): Neon, YouTube, Google OAuth. Never expose to client components.
- AdSense is gated behind `NEXT_PUBLIC_ADSENSE_CLIENT_ID` / `NEXT_PUBLIC_AD_SLOT_*` env vars (`components/ads/`, `lib/ads/config.ts`); sitemap/robots via `app/sitemap.ts` / `app/robots.ts`.

### Admin panel and analytics

- `/admin` lives in `app/admin/`, outside `app/[locale]`, so it has no public navbar, ads or tracking. `middleware.ts` excludes it from locale routing. UI copy is Turkish only.
- `requireAdmin()` in `lib/admin/guard.ts` must be the first call in anything under `/admin`. Anyone who is not the admin gets a plain 404. The rules live in `lib/admin/access.ts`: the Google e-mail must be verified, listed in `ADMIN_EMAILS`, and signed in within 12 hours. An empty list means nobody gets in. Next.js middleware does not cover `/api`, so never rely on it for admin checks.
- `ADMIN_DEV_BYPASS=1` skips the check only under `next dev`.
- Events go from `lib/analytics/client.ts` to `POST /api/analytics/collect`, a write-only endpoint, and into `analytics_events` through `lib/analytics/store.ts` (server-only). `lib/analytics/events.ts` is an allowlist with no free-text field. **Never send participant names, winners or matches**: the privacy page and Secret Santa copy promise they stay out of these records.
- New tools must call `trackDraw(tool, counts)` when a draw finishes, and the tool name must be added to `TOOLS`. Funnel steps use `trackAction` (`cta_click`, `list_imported`, `card_printed`, `whatsapp_share`, `qr_generated`, `santa_link_opened`, `santa_link_invalid`, `santa_links_all_sent`, `draw_saved`, `feedback_shown`/`feedback_answered`/`feedback_skipped`); add new names to `EVENT_NAMES` and the admin labels.
- Optional GA4: `NEXT_PUBLIC_GA_MEASUREMENT_ID` loads `components/analytics/ConsentedGoogleAnalytics.tsx` only after cookie consent; events are mirrored with the pathname only. The privacy notice mentions GA4 only while the variable is set.
- The admin **Üyeler** tab (`components/admin/MembersView.tsx`, `lib/admin/members.ts`) lists members: `auth_members` (`lib/auth/memberStore.ts`, upserted from the jwt callback on sign-in and every few hours while a session is used) merged with `auth_users` and e-mails linked in analytics. Time on site is estimated from linked analytics events (consent + verified e-mail, 90 days). Account deletion calls `forgetMember`.
- `/admin/marketing` is an editable SVG studio (Instagram story/post, A4 poster, A4 QR poster) with PNG/SVG export; copy in `lib/marketing/campaigns.ts`, QR via the `qrcode` package.
- Raw IPs and user agents are not stored. Without consent, the visitor key changes daily. A persistent browser ID and the signed-in e-mail are used only after statistics cookies are allowed.
- Cookie consent (`lib/consent.ts`, pure and tested; read and written by `lib/analytics/client.ts`) has two purposes chosen separately: `analytics` (visitor ID, e-mail link, GA4) and `ads` (AdSense). It is stored as JSON under `yulasanta_cookie_consent_v3` and expires after 12 months; the old `_v2` answers are migrated. `getConsent()` reports the analytics purpose to the collect endpoint, `hasAdsConsent()` gates AdSense. The footer's "Cookie settings" calls `openConsentSettings()`, which reopens `components/CookieConsent.tsx` in its settings view. Withdrawing a purpose deletes Google's cookies on our domain and reloads the page. Vercel Web Analytics gets `beforeSend={stripUrlToPath}` (`lib/analytics/stripUrl.ts`) so `/proof?d=` and `/s#` never reach it.
- Rows carry `env` (`VERCEL_ENV`, else `development`), so localhost traffic stays apart from production. Rows older than 90 days are purged by a 1% chance on each write, as there is no cron job.
- The landing page's live draw stats (`components/home/DrawStats.tsx`) read `GET /api/stats/draws`, which sums `draw_stats_daily` (env, day, tool, draws). `insertEvents` increments it for every `draw_completed`, and `ensureSchema` rebuilds the last 3 days from `analytics_events` with `GREATEST`. The table has no visitor data, so it is not purged. Counting starts at `PUBLIC_STATS_START`; dice, coin flip, random number and gift ideas are excluded, and the section stays hidden below `PUBLIC_STATS_MIN_TOTAL` except under `next dev` (`lib/analytics/publicStats.ts`).
