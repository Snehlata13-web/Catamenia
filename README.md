# Catamenia

**A daily cycle-synced lifestyle coach for Indian women.**

Catamenia turns a user's menu, extra food budget, cycle phase, sleep, and symptoms into a practical daily plan:

- What to eat and avoid from the available menu
- Affordable food add-ons that fit the user's budget
- A cycle-aware workout
- A simple sleep habit
- Safety nudges related to periods and symptoms

Catamenia is a prevention-focused lifestyle app. It supports healthy habits that may help lower the risk of hormonal imbalance and PCOS/PCOD. It does not diagnose conditions or recommend medicines, and the app always displays a medical disclaimer.

## Daily app flow

```text
Welcome / Sign up / Email confirmation code
                    |
                    v
                Onboarding
  health signs -> last period -> food -> budget
  -> workout -> about you
                    |
                    v
                 Today tab
  cycle phase -> daily plan -> progress -> add-ons
  -> workout -> sleep habit -> safety alerts
                    |
                    +----> Check-in (+)
                    |      sleep, symptoms, stress,
                    |      movement, water
                    |      -> refresh today's plan
                    |
                    +----> Day Plan -> full daily timeline
                    |
                    +----> Log period -> cycle history

Cycle tab: phases, calendar, predicted period
Menu tab: everyday/weekday menu, quick add, photo scan
You tab: profile, winter mode, reminders, account
```

### Main screens

| Area | Purpose |
|---|---|
| Welcome and auth | Sign up, confirm an email address, sign in, and sign out |
| Onboarding | Six steps for health signs, last period, diet, budget, workout, and basic profile |
| Today | Cycle phase, nutrition insight, meal guidance, budget add-ons, workout, and sleep habit |
| Day Plan | Full timeline: wake, breakfast, lunch, snack, movement, dinner, and wind down |
| Cycle | Four cycle phases, monthly calendar, period history, and next-period estimate |
| Menu | Everyday and weekday menus, meal quick-add, and menu photo scanning |
| Check-in | Update sleep, bedtime, energy, stress, symptoms, activity, and water |
| Log period | Save period start/end dates, flow, and notes |
| You | Edit profile, set winter mode and reminders, or delete the account |

## Tech stack

| Part | Technology |
|---|---|
| Mobile | Expo SDK 58, React Native 0.88, Expo Router, TypeScript |
| State and data | TanStack React Query |
| Backend | Node.js 22, Express 5, Zod validation |
| AWS | Lambda, API Gateway, DynamoDB, Cognito, S3, Textract, Bedrock/Strands, EventBridge Scheduler |
| Local services | Dynalite, cognito-local |
| Testing | Vitest, Supertest |
| Infrastructure | AWS SAM / CloudFormation |

## Repository structure

```text
Catamenia/
├── backend/                 Express API and AWS infrastructure
│   ├── src/routes/          HTTP routes
│   ├── src/services/        plan, cycle, nutrition, menu, budget, and AI logic
│   ├── src/data/            Indian dishes, foods/add-ons, and workouts
│   ├── src/db/              DynamoDB single-table access
│   ├── src/lambda/          API and reminders Lambda handlers
│   ├── tests/               unit and integration tests
│   └── template.yaml        SAM/AWS resources
└── mobile/                  Expo mobile and web app
    ├── src/app/             Expo Router screens
    ├── src/components/      shared UI and aura
    ├── src/hooks/           React Query hooks
    ├── src/lib/             API, auth, theme, menu, and day-plan helpers
    └── assets/              app icons and splash assets
```

## How a daily plan is created

AI is used for written coaching when enabled. Meal choices, nutrition, budget, and safety checks are computed by application logic.

```text
Profile / menu / cycle / period / daily log
                    |
                    v
Cycle phase + nutrition targets + menu nutrition
                    |
                    v
Budget engine -> useful add-ons within budget
Workout planner -> cycle-aware workout
Sleep coach -> practical sleep habit
Safety checks -> period/symptom alerts
                    |
                    v
Computed plan + rule-based coach
                    |
                    +-> Optional Bedrock/Strands coaching
                    |
                    v
Saved plan for today
```

Key behavior:

- Changes to the profile, menu, period, daily log, or budget refresh today's plan.
- Refreshing a plan does not require an AI call.
- Completed tasks remain completed. Ticked add-ons stay with their meal.
- Spending never exceeds the user's budget.
- Increasing the budget never reduces nutrition coverage.
- Personally identifying information (name, email, or phone) is not sent to Bedrock.
- Flax and pumpkin seeds are used in menstrual and follicular phases; sunflower and sesame seeds (til) in ovulation and luteal phases.
- Winter mode adds winter-season foods, removes cooling foods, moves walks indoors, and switches to winter health tips.

## Backend architecture

```text
Mobile app
    |
    | Cognito ID token
    v
API Gateway -> Lambda -> Express API
                           |
                           ├── DynamoDB single table
                           ├── Cognito account operations
                           ├── Bedrock Nova + Strands
                           ├── S3 -> Textract/Bedrock menu scan
                           └── Expo push reminders

EventBridge Scheduler (every 30 minutes)
    -> Reminders Lambda
    -> 8 AM local reminder / period heads-up within 2 days
```

User data is stored in one DynamoDB table, using `pk = USER#<id>` and sort keys such as:

- `PROFILE`
- `PERIOD#<id>`
- `LOG#<YYYY-MM-DD>`
- `MENU#<day>`
- `PLAN#<YYYY-MM-DD>`

For detailed service notes, menu analysis, food estimate caching, and the full API reference, see [backend/README.md](backend/README.md).

## Mobile design

- Warm cream base: `#F8F3EF`
- Phase-tinted drifting aura
- Frosted-glass cards
- Instrument Serif headings with italic accents
- Plus Jakarta Sans body text
- Thin Ionicons and deep-plum pill buttons
- Soft entrance, press, and tab transitions

Shared UI lives in [mobile/src/components/ui.tsx](mobile/src/components/ui.tsx), and theme tokens are in [mobile/src/lib/theme.ts](mobile/src/lib/theme.ts).

## Local setup

### Requirements

- Node.js 22+
- npm
- Expo Go for testing on a phone
- AWS CLI and SAM CLI (only required for AWS deployment)

### 1. Start the backend

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

This starts:

- API at `http://localhost:4000`
- Local DynamoDB at `http://localhost:8000`
- Local Cognito at `http://localhost:9229`

Local data is stored in `backend/.local/`. AI is disabled locally by default. Local Cognito prints sign-up confirmation codes in the terminal.

### 2. Start the mobile app

For web:

```bash
cd mobile
npm install
npx expo start --web
```

For a phone:

```bash
npx expo start
```

Keep the phone and development computer on the same Wi-Fi network, then scan the QR code. In development, the app discovers the backend through the Expo development host.

For a release build, set the public API URL in `mobile/.env`:

```env
EXPO_PUBLIC_API_URL=https://<api-gateway-id>.execute-api.<region>.amazonaws.com
```

## Environment variables

### Backend

```text
AWS_REGION
TABLE_NAME
COGNITO_USER_POOL_ID
COGNITO_CLIENT_ID
AI_ENABLED
BEDROCK_MODEL_ID
BEDROCK_FALLBACK_MODEL_ID
BEDROCK_VISION_MODEL_ID
MENU_SCAN_BUCKET
```

Additional variables for smoke tests and local AWS mode are documented in `.env.example` and [backend/README.md](backend/README.md).

### Mobile

```text
EXPO_PUBLIC_API_URL
```

This is a public configuration value. Never commit secrets in environment files.

## Checks and tests

Run the backend tests, mobile type check, and lint after making changes:

```bash
# Backend
cd backend
npm test

# Mobile
cd mobile
npx tsc --noEmit
CI=1 npx expo lint
```

Backend tests cover unit and integration behavior using local test services.

## Deploy to AWS

```bash
aws configure
cd backend
sam build
sam deploy
```

The deployment outputs include:

- `ApiUrl`
- `UserPoolId`
- `UserPoolClientId`
- `MenuScanBucketName`

Set `ApiUrl` as the mobile release environment's `EXPO_PUBLIC_API_URL`, then check the deployed API:

```bash
cd backend
npm run smoke
```

For AWS region, Bedrock, and Textract details, see [backend/README.md](backend/README.md).

**The AWS stack has not been deployed yet.** Deployment requires the project owner's AWS account and credentials.

## API overview

| Method | Route | Purpose |
|---|---|---|
| `GET /api/auth/me` | Auth | Get the current user and profile |
| `GET / PUT /api/profile` | Profile | Read or update profile and onboarding data |
| `GET /api/cycle/status` | Cycle | Get current cycle phase and day |
| `GET / POST /api/cycle/periods` | Period | List or log periods |
| `GET / PUT / DELETE /api/logs/:date` | Check-in | Read, save, or delete a daily log |
| `GET / PUT /api/menu` | Menu | Read or update the weekly menu |
| `POST /api/menu/analyze` | Menu | Analyze nutrition and suggest dish swaps |
| `POST /api/menu/scan/upload-url` | Menu scan | Get a presigned photo upload URL |
| `POST /api/menu/scan` | Menu scan | Create a weekly timetable draft |
| `POST / GET /api/plans/today` | Plan | Create or get today's plan |
| `PATCH /api/plans/:date/tasks/:key` | Plan | Mark a task done or not done |
| `PUT /api/plans/today/budget` | Budget | Update today's budget and add-ons |

See [backend/README.md](backend/README.md) for all routes and request details.

## Release status

Ready:

- Mobile app structure and branded assets
- Android package: `com.catamenia.app`
- iOS bundle identifier: `com.catamenia.app`
- AWS SAM infrastructure template
- Local backend and mobile development

Remaining before an AWS/APK release:

1. Configure AWS credentials.
2. Run `sam build && sam deploy`.
3. Set `EXPO_PUBLIC_API_URL`.
4. Add an EAS preview profile in `eas.json`.
5. Initialize the EAS project and build the APK.
6. Configure Amazon SES if more than 50 sign-up emails per day are needed.

## Safety

Catamenia supports lifestyle prevention and education. It is not a substitute for medical diagnosis, treatment, or urgent care.
