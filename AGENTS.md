# Catamenia: agent guide

Catamenia is a daily cycle-synced lifestyle coach for Indian women (mostly students in hostels and PGs, and women
eating home food or tiffin). Each day it turns her menu, a small extra food budget, her cycle phase, sleep and symptoms
into one plan: what to eat and skip, cheap add-ons, a workout, and a sleep habit.

**Positioning:** prevention only. The app helps her *lower the chances* of hormonal imbalance and PCOD/PCOS. It never
diagnoses, never says she has a condition, never mentions medicines, and always shows the medical disclaimer.

## Repo layout
```
backend/    Node 22 + Express 5 API (JavaScript, ES modules) on AWS: Lambda + API Gateway, DynamoDB, Cognito,
            Bedrock (Nova) + Strands Agents, S3 + Textract, EventBridge Scheduler. SAM in backend/template.yaml
mobile/     Expo SDK 58 app (React Native 0.88, Expo Router, TypeScript). Has its own mobile/AGENTS.md: read it too
```
There is no git repo at the top level, and `mobile/` has its own git repo. Nothing has been deployed yet.
Supabase and Gemini were removed (Dec 2026); old keys are in `backend/.env.supabase-backup` and `mobile/.env.supabase-backup`.

## Commands
```bash
# backend
cd backend && npm run dev     # API on :4000 + local DynamoDB (dynalite, :8000) + local Cognito (cognito-local, :9229)
                              # sign-up codes are printed in this terminal; data in backend/.local/
npm test                      # Vitest: unit + integration (in-memory dynalite), about 160 tests
npm run dev:aws               # local API against real AWS (values from sam deploy outputs in .env)
sam build && sam deploy       # deploy everything (see backend/README.md)
npm run smoke                 # end-to-end against the deployed API

# mobile
cd mobile && npx expo start --web   # the owner tests in Chrome device mode (no Xcode / Android Studio)
npx tsc --noEmit && CI=1 npx expo lint
```
Run backend tests, mobile typecheck and lint after every change. All of them must be clean.

## Backend architecture (`backend/src`)
- **`routes/`**: thin Express routers. Inputs are validated with Zod (`validation/schemas.js`) through `middleware/validate.js`.
- **`services/planService.js`**: the heart of the app.
  - `generateTodayPlan`: computes the plan and asks the AI coach (Strands agent on Bedrock) for the written parts.
  - `refreshTodayPlan`: re-plans today without AI after any change.
- **Computed, never from AI:**
  - `cyclePhase.js` / `cycleService.js`: phase and day of cycle
  - `menuNutrition.js`: parses "2 roti, dal" and totals nutrition
  - `nutritionTargets.js`: ICMR-NIN 2020 / WHO targets from age, height and weight
  - `budgetEngine.js`: add-ons
  - `dishSwaps.js`: healthier alternatives
  - `workoutPlanner.js`, `sleepCoach.js`, `safetyChecks.js`
- **Data:**
  - `data/dishes.js`: about 130 Indian dishes, nutrition per mess serving, aliases, tags, role and diet
  - `data/foods.js`: priced add-ons and seed/herbal boosters, with `buyAs` pack prices
  - `data/workouts.js`: exercises with `how` and `benefit`
- **AI** (only when `AI_ENABLED=true`; locally it is off because Bedrock needs AWS credentials):
  - `ai/bedrock.js`: shared `generateJson` on Bedrock Converse (forced tool call = structured output), fallback from `BEDROCK_MODEL_ID` to `BEDROCK_FALLBACK_MODEL_ID`, timeout, optional images.
  - `coach/coachAgent.js`: a Strands agent that reads the computed plan through read-only tools and writes insight, menu audit and encouragement. `coach/ruleBasedCoach.js` is the fallback when AI fails or is off.
  - `foodEstimator.js`: estimates foods missing from the catalogue once, cached globally (`pk = FOOD#<name>`).
  - `menuScan.js`: menu photo → S3 (presigned PUT) → Textract lines → Bedrock (or `menuText.js` heading parser) → draft menu. Without Textract (AWS Free plan) Bedrock Nova Lite reads the photo. The photo is deleted after reading.
- **Reminders:** `reminders.js`, run every 30 minutes by EventBridge Scheduler (`lambda/reminders.js`): one Expo push at 8 am local time, a period heads-up instead when it is due within 2 days.
- **Auth:** Cognito ID tokens checked in `services/cognitoAuth.js` (pool JWKS, client id, `token_use: id`). The app user item is created on the first request. The app talks to Cognito directly (`mobile/src/lib/auth.ts`) and gets the pool settings from `GET /api/meta/auth-config`.
- **DB:** one DynamoDB table (`db/index.js`): `pk = USER#<id>` with `sk` PROFILE (user + profile + push tokens), PERIOD#<id>, LOG#<date>, MENU#<day>, PLAN#<date> (tasks inside the plan item). No transactions (dynalite has none): writes are single-item.

### Rules that must hold
- **Prices and budget are deterministic.** `selectAddOns` searches every affordable combination. It must never exceed the budget, should get as close as possible to the nutrition targets, and must not spend money that adds nothing. More budget must never mean less coverage (this is tested).
- **Only non-identifying data goes to Bedrock:** no name, email or phone. Food estimates send food names only.
- **Any change re-plans today:** profile, menu, period, daily log or budget triggers `refreshTodayPlan`.
  - It costs no AI call and no regeneration.
  - Ticks are kept. Ticked add-ons stay in the plan at their meal (already eaten or bought), and a meal whose add-ons are all ticked gets no new ones.
  - If the menu or phase changed, those texts are rewritten by the rule-based coach.
  - `regenerate: true` is the only AI rewrite, limited by `PLAN_GENERATIONS_PER_DAY`. The app has no Rebuild button any more (the winter toggle took its place).
- **Meal source wording:** never call home food "mess food". Wording follows `mealSource` (hostel, pg, home, tiffin).
- **Seed cycling is intentional:** flax + pumpkin in the menstrual and follicular phases, sunflower + til in the ovulation and luteal phases.
- **Winter mode** (`profile.winterMode`, the round snowflake button on Today and Your day): adds `season: 'winter'` foods, drops `cooling` ones, moves walks indoors and switches `healthTips` (the Tips tab) to winter versions. Off means the plan is unchanged.
- **Kept for compatibility only:** `goalMode` and `conditions` stay in the schema and API for old data, but are no longer asked or used for messaging.

## Mobile architecture (`mobile/src`)
- **`app/`**: routes.
  - `(auth)`: welcome, sign-in, sign-up with a "check your inbox" screen.
  - `onboarding`: 6 steps (health signs, last period, food, budget, workout, about you).
  - `(tabs)`: Today, Cycle, Menu, You.
  - Other screens: `check-in` (+ button, 4 steps), `day-plan` (full timeline), `edit-profile`, `log-period`.
- **`lib/api.ts`**: fetch client.
  - Refreshes the token once on 401, then signs out.
  - API URL comes from `EXPO_PUBLIC_API_URL`, or in development from the Expo dev host on port 4000.
  - Release builds throw if the URL is missing.
- **`hooks/useData.ts`**: React Query hooks. Mutations that change plan inputs invalidate `keys.plan`.
- **`lib/dayPlan.ts`**: turns a plan into timeline steps (wake, breakfast, lunch, snack, move, dinner, wind down). `lib/menuItems.ts` parses and searches menus.
- **Menus:** stored as text such as `"2 Roti, Dal, Salad"`.
  - The "Every day" (`default`) menu is used on any weekday without its own menu.
  - A weekday menu replaces it fully, not per meal.

## Design system (the owner likes it, keep it)
- **Look:**
  - Cream base `#F8F3EF` with drifting pastel aura blobs tinted by phase (`components/Aura.tsx`, `lib/theme.ts`).
  - Frosted glass cards.
  - Instrument Serif headings with italic accents; Plus Jakarta Sans body.
  - Thin Ionicons, deep plum (`colors.ink`) pill buttons. Button text uses the serif font; ghost buttons are serif italic.
- **Use the primitives** in `components/ui.tsx` (`AppText`, `Button`, `Card`, `Chip`, `Pill`, `MiniRing`, `Enter`, ...) and `Screen.tsx`.
- **Web gotchas:**
  - Wrap exit animations in `nativeExit()`, otherwise they crash on web with removeChild.
  - Aura gradient IDs use `useId()`.
  - A card's BlurView sits at `zIndex: -1`.

## Owner preferences
- Replies in **Hinglish**, short and clear.
- **Keep the UI light:** no clutter, no extra explainer lines or buttons that were not asked for. If unsure, ask instead of adding.
- No "generic AI" look. Do not redesign the soothing style; refine within it.
- **Prices must be realistic** Indian kirana / dairy pack prices.
- **Visual checks:** the owner uses the same Chrome browser. Open your own tab for checks, don't click around in the tab they are using, and close it when done.

## Environment and secrets
- **`backend/.env`** (gitignored): `AWS_REGION` (ap-southeast-2: new Indian accounts are put in Sydney), `TABLE_NAME`, `COGNITO_*` (filled by `npm run dev` locally), `AI_ENABLED`, `BEDROCK_*`, `MENU_SCAN_BUCKET`, `SMOKE_*`, `TEST_USER_EMAIL` / `TEST_USER_PASSWORD`. No API keys: on AWS the Lambda role grants access.
- **`mobile/.env`:** only the optional public `EXPO_PUBLIC_API_URL` (the `ApiUrl` output) for release builds.
- **Never print secrets.** Ask for explicit confirmation before deleting anything on AWS (users, items, stacks).
- **Test accounts:** the owner signs up again herself (local Cognito data is in `backend/.local/`).

## Release status (APK not built yet)
Done:
- branded icons in `mobile/assets`
- `android.package` and `ios.bundleIdentifier` set to `com.catamenia.app`
- AWS stack in `backend/template.yaml` (not deployed yet: the owner logs in to AWS later)

Still to do when the owner is ready:
1. `aws configure`, then `cd backend && sam build && sam deploy` (steps in `backend/README.md`).
2. Add `mobile/eas.json` with a `preview` profile (`distribution: internal`, `android.buildType: apk`, `environment: preview`).
3. Set `EXPO_PUBLIC_API_URL` (the `ApiUrl` output) with `eas env:set`; run `eas init` so push reminders get a project id.
4. Build with `npx eas-cli@latest build -p android --profile preview`.
5. For more than 50 sign-up emails a day, connect Amazon SES to the Cognito user pool.

Known follow-ups:
- Iron rarely reaches its 29 mg target from cheap add-ons; the coach adds tips for it.
