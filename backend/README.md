# Catamenia API

A Node.js + Express backend on AWS for a daily hormone-health coach for Indian women (prevention only). Every
morning it turns her mess, PG, tiffin or home menu, a small extra food budget, her sleep and stress log, and her
cycle phase into one plan:

- **Hormone insight**: what her body needs today
- **Menu audit**: what to eat or avoid from her menu, with portion and food-order tweaks
- **Budget add-ons**: zero-cook items and seed-cycling boosters, always within her budget (prices come from our own catalogue, never from the AI)
- **Cycle-synced workout**: 15–25 minutes, bodyweight only, fits a hostel room (indoors in winter mode)
- **Sleep fix** and **health tips** (winter versions in winter mode)
- **Safety alerts**: for example 90+ days without a period, or heavy bleeding
- **Menu photo scan**: a photo of the menu board fills in the day's menu
- **Morning reminders** with a period heads-up, as push notifications

Everything except the written coaching is computed. The written parts come from a **Strands agent on Amazon
Bedrock (Nova)**; when AI is off or fails, a built-in rule-based coach writes them, so a plan is always returned.

## AWS architecture

```
Expo app ──► Cognito (sign-up, email code, sign-in, ID token)
   │
   ├──► API Gateway (HTTP API) ──► Lambda: Express app (src/lambda/api.js)
   │                                  ├── DynamoDB (single table)
   │                                  ├── Bedrock Nova: Strands coach agent, food estimates, menu photos
   │                                  ├── Textract: menu photo text
   │                                  └── Cognito: delete login
   └──► S3 (menu photo, uploaded with a presigned URL, deleted after reading)

EventBridge Scheduler (every 30 min) ──► Lambda: reminders (src/lambda/reminders.js) ──► Expo push
```

| Service | Used for | Where |
|---|---|---|
| API Gateway + Lambda | The API (Express via `@codegenie/serverless-express`) | `template.yaml`, `src/lambda/` |
| DynamoDB | All data, one table: `pk = USER#<id>`, `sk = PROFILE / PERIOD#… / LOG#… / MENU#… / PLAN#…`; food estimates under `FOOD#…` | `src/db/index.js` |
| Cognito | Email + password, 6-digit email code, ID tokens (verified with the pool's JWKS) | `src/services/cognitoAuth.js`, `mobile/src/lib/auth.ts` |
| Bedrock (Nova Pro, Nova Lite fallback) | Coaching, food estimates, reading menu photos | `src/services/ai/bedrock.js` |
| Strands Agents | The coach agent reads the computed plan through tools and returns the coach schema | `src/services/coach/coachAgent.js` |
| S3 + Textract | Menu photo upload and text detection | `src/services/menuScan.js` |
| EventBridge Scheduler | Runs the reminders job every 30 minutes | `template.yaml`, `src/services/reminders.js` |
| CloudWatch Logs | Lambda logs (automatic) | – |
| SAM | Builds (esbuild) and deploys everything above | `template.yaml`, `samconfig.toml` |

**AWS Free plan notes:**
- New accounts made from India are placed in **Sydney (ap-southeast-2)**; the template and `samconfig.toml` use it,
  and the `apac.` Nova inference profiles serve it.
- **Textract is a Paid-plan service.** On the Free plan the menu scan automatically falls back to Bedrock (Nova Lite)
  reading the photo itself, which also handles Hindi and handwriting better. Upgrading to the Paid plan (credits
  still apply) turns Textract on with no code change.
- Bedrock has no free allowance; it is paid from the account credits. Nova Lite and Pro are cheap per plan.

## Run locally (no AWS account needed)

```bash
cd backend
npm install
cp .env.example .env   # only if .env does not exist yet
npm run dev            # API on :4000 + local DynamoDB (:8000) + local Cognito (:9229)
npm test               # Vitest: unit + integration, in-memory DynamoDB
```

`npm run dev` starts [dynalite](https://github.com/architect/dynalite) and
[cognito-local](https://github.com/jagregory/cognito-local) next to the API, so sign-up, sign-in and all data work
offline. Data stays in `backend/.local/`. Cognito-local does not send emails: **the 6-digit confirmation code is
printed in this terminal** after sign-up ("Code: 123456"). It also cannot resend codes.

Locally `AI_ENABLED=false` (Bedrock needs AWS credentials), so plans use the rule-based coach, and menu scanning is
off (no S3). To use real Bedrock from your machine, run `aws configure`, then set `AI_ENABLED=true`.

## Deploy to AWS

Needs the [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) and the
[SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html).

```bash
aws configure                # access key of an IAM user (or `aws configure sso`), region ap-southeast-2
cd backend
sam build                    # bundles both Lambdas with esbuild
sam deploy                   # first time: review the change set and answer y
```

The outputs give `ApiUrl` (for the app's `EXPO_PUBLIC_API_URL`), `UserPoolId`, `UserPoolClientId`,
`MenuScanBucketName` and `TableName`. Then:

```bash
# end-to-end check against the deployed stack (fill SMOKE_API_URL, TEST_USER_*, SMOKE_USER_POOL_ID in .env)
npm run smoke
sam logs -n ApiFunction --stack-name catamenia --tail   # CloudWatch logs
```

`sam deploy --parameter-overrides AiEnabled=false` runs without Bedrock. In a US region, also pass
`BedrockModelId=us.amazon.nova-pro-v1:0 BedrockFallbackModelId=us.amazon.nova-lite-v1:0 BedrockVisionModelId=us.amazon.nova-lite-v1:0`.

Cognito sends confirmation emails itself (50 a day). For more, connect Amazon SES to the user pool.

## API
All routes are under `/api`. Send `Authorization: Bearer <Cognito ID token>` on every route except `meta/*`.
Dates are `YYYY-MM-DD` in the user's timezone (default `Asia/Kolkata`). Errors look like `{ "error": { "message", "details?" } }`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/auth/me` | Current user + profile (created on the first call after sign-up) |
| DELETE | `/auth/me` | Delete the Cognito login and **all** app data |
| GET / PUT | `/profile` | Symptoms, diet, kitchen, budget, workout space/minutes, winter mode, reminders, cycle averages, language, timezone. PUT is partial and marks onboarding complete |
| PUT | `/profile/push-token` | `{ token }` the phone's Expo push token, for reminders |
| GET | `/cycle/status` | Phase, day of cycle, next expected period, days late, irregularity |
| GET / POST | `/cycle/periods` | List or log a period `{ startDate, endDate?, flow?, notes? }` |
| PATCH / DELETE | `/cycle/periods/:id` | Edit (e.g. add `endDate`) or remove |
| GET | `/logs?from&to` | Daily check-ins (default: last 30 days) |
| GET / PUT / DELETE | `/logs/:date` | Upsert a check-in `{ sleepHours, bedtime "HH:mm", energy, stress, mood, symptoms, activityMinutes, mealsEaten, waterGlasses, notes }` |
| GET / PUT | `/menu` | Weekly menu `{ default?, mon?, …, sun? }`, each `{ breakfast, lunch, snack, dinner }` |
| GET | `/menu/today` | Today's menu (weekday, else `default`) |
| POST | `/menu/analyze` | `{ menu }` → per-meal and daily nutrition vs targets, with healthier swaps. Foods outside the catalogue are estimated once by Bedrock and cached for everyone |
| POST | `/menu/scan/upload-url` | `{ contentType: "image/jpeg" }` → `{ key, uploadUrl, headers }` to PUT the photo to S3 |
| POST | `/menu/scan` | `{ key }` → `{ menu, source: "textract" \| "bedrock" }`, a draft menu (nothing is saved) |
| POST | `/plans/today` | Get or create today's plan. `{ regenerate?: true, menu?: {…} }` rebuilds it (limited per day) |
| GET | `/plans/today`, `/plans/:date` | A saved plan |
| GET | `/plans?from&to` | History with `done` / `total` task counts |
| GET | `/plans/streak` | Consecutive days with at least half the tasks done |
| PATCH | `/plans/:date/tasks/:key` | `{ done: true }` ticks a task |
| PUT | `/plans/today/budget` | `{ dailyExtraBudget }` saves the budget and re-chooses today's add-ons |
| GET | `/meta/options`, `/meta/foods`, `/meta/dishes` | Enum values for forms; food, booster and dish catalogues |
| GET | `/meta/auth-config` | Public Cognito settings (`region`, `clientId`, `endpoint`) the app signs in with |

Changing the profile, the menu, a period or a daily log re-plans today straight away without an AI call. Ticks are
kept, ticked add-ons stay at their meal, and a changed menu or cycle phase gets fresh rule-based text.

## Project structure
```
template.yaml, samconfig.toml   SAM: every AWS resource
scripts/dev.js                  local API + DynamoDB + Cognito
scripts/smoke-test.js           end-to-end check against the deployed API
src/
  app.js, server.js
  lambda/api.js, reminders.js   Lambda entry points
  config/env.js                 env validation
  middleware/auth.js            Cognito ID token check + first-login account creation
  db/index.js                   DynamoDB client, single-table helpers
  data/                         priced food catalogue, boosters, workout library, dishes
  services/
    ai/bedrock.js               Bedrock Converse with structured (tool) output and model fallback
    coach/                      Strands coach agent, rule-based fallback, shared output schema
    menuScan.js, menuText.js    S3 upload URL, Textract / Bedrock reading, heading parser
    reminders.js                morning + period reminders through Expo push
    cyclePhase.js, menuAnalysis.js, menuNutrition.js, nutritionTargets.js, dishSwaps.js,
    foodEstimator.js, budgetEngine.js, workoutPlanner.js, sleepCoach.js, safetyChecks.js, healthTips.js
    planService.js              assembles, saves and tracks daily plans
    cognitoAuth.js, userService.js, cycleService.js, logService.js, menuService.js
  routes/                       one router per resource
tests/unit, tests/integration
```

*This app supports lifestyle health and does not replace medical advice.*
