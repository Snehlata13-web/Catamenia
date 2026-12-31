# Catamenia

**Catamenia ek daily cycle-synced lifestyle coach hai Indian women ke liye.**

Har din app menu, extra food budget, cycle phase, sleep aur symptoms ko milakar ek practical plan deti hai:

- aaj kya khana aur kya avoid karna hai
- kaunse cheap add-ons budget ke andar useful rahenge
- cycle ke hisaab se ek light workout
- simple sleep habit
- period aur symptoms ke liye safety nudges

Catamenia prevention ke liye hai: hormones aur PCOS/PCOD risk ko lower karne me lifestyle support deti hai. Ye diagnosis nahi karti, medicines mention nahi karti, aur app mein medical disclaimer visible rehta hai.

## App ka daily flow

```text
Welcome / Sign up / Email code
          |
          v
      Onboarding
  health signs -> period -> food -> budget
  -> workout -> about you
          |
          v
      Today tab
  cycle ring -> plan -> progress -> add-ons
  -> workout -> sleep habit -> safety
          |
          +----> Check-in (+) -> sleep, symptoms,
          |                      stress, movement, water
          |                      -> today's plan refresh
          |
          +----> Day Plan -> complete timed timeline
          |
          +----> Log period -> period history update

Cycle tab: phases, calendar, predicted period
Menu tab:  everyday/weekday menu, quick add, photo scan
You tab: profile, winter mode, reminders, account
```

### Main screens

| Area | Kya karta hai |
|---|---|
| Welcome & auth | Sign up, email confirmation code, sign in aur sign out |
| Onboarding | 6 steps mein health signs, last period, diet, budget, workout aur basic profile collect karta hai |
| Today | Aaj ka cycle phase, nutrition insight, meal guidance, budget add-ons, workout aur sleep habit |
| Day Plan | Poore din ka timeline: wake, breakfast, lunch, snack, move, dinner aur wind down |
| Cycle | Four cycle phases, monthly calendar, period history aur next period estimate |
| Menu | Daily menu aur Mon-Sun menus; meal text quick-add aur menu photo scan support |
| Check-in | Sleep, bedtime, energy, stress, symptoms, activity aur water update |
| Log period | Period start/end, flow aur notes save karta hai |
| You | Profile edit, winter mode, reminders aur account deletion |

## Tech stack

| Part | Technology |
|---|---|
| Mobile | Expo SDK 58, React Native 0.88, Expo Router, TypeScript |
| State/data | TanStack React Query |
| Backend | Node.js 22, Express 5, Zod validation |
| AWS deploy | Lambda, API Gateway, DynamoDB, Cognito, S3, Textract, Bedrock/Strands, EventBridge Scheduler |
| Local services | Dynalite, cognito-local |
| Testing | Vitest, Supertest |
| Infra | AWS SAM / CloudFormation |

## Repository structure

```text
Catamenia/
├── backend/                 Express API aur AWS infrastructure
│   ├── src/routes/          thin HTTP routes
│   ├── src/services/        plan, cycle, nutrition, menu, budget aur AI logic
│   ├── src/data/            Indian dishes, foods/add-ons aur workouts
│   ├── src/db/              DynamoDB single-table access
│   ├── src/lambda/          API aur reminders Lambda handlers
│   ├── tests/               unit aur integration tests
│   └── template.yaml        SAM/AWS resources
└── mobile/                  Expo mobile/web app
    ├── src/app/             Expo Router screens
    ├── src/components/      shared UI aur aura
    ├── src/hooks/           React Query hooks
    ├── src/lib/             API, auth, theme, menu aur day-plan helpers
    └── assets/              app icons aur splash assets
```

## Plan kaise banata hai

AI writing ke liye use hoti hai; meal choices, nutrition, budget aur safety ka main logic deterministic hai.

```text
Profile / menu / cycle / period / daily log
                  |
                  v
Cycle phase + nutrition target + menu nutrition
                  |
                  v
Budget engine -> cheapest useful add-ons
Workout planner -> cycle-suitable workout
Sleep coach -> practical sleep habit
Safety checks -> period/symptom alerts
                  |
                  v
Computed plan + rule-based coach
                  |
                  +-> Bedrock/Strands optional AI rewrite
                  |
                  v
Saved today plan
```

Important invariants:

- Profile, menu, period, daily log aur budget change hone par today plan refresh hota hai.
- Plan refresh AI call ke bina deterministic re-plan hota hai.
- Completed/ticked tasks preserve rehte hain. Ticked add-ons apne meal par remain karte hain.
- Budget se zyada spend kabhi nahi hota.
- More budget se coverage kam nahi hoti.
- AI ko name, email ya phone nahi milta.
- Flax + pumpkin menstrual aur follicular phases mein; sunflower + til ovulation aur luteal phases mein.
- Winter mode winter foods add karta hai, cooling foods drop karta hai aur indoor workout/sleep tips adjust karta hai.

## Backend architecture

```text
Mobile
  |
  | Cognito ID token
  v
API Gateway -> Lambda -> Express API
                           |
                           ├── DynamoDB single-table
                           ├── Cognito account operations
                           ├── Bedrock Nova + Strands
                           ├── S3 -> Textract/Bedrock menu scan
                           └── Expo push reminders

EventBridge Scheduler (30 min)
  -> Reminders Lambda
  -> 8 AM local reminders / 2-day period heads-up
```

DynamoDB data ek table mein PARTITION `pk = USER#<id>` aur sort keys ke through store hota hai:

- `PROFILE`
- `PERIOD#<id>`
- `LOG#<YYYY-MM-DD>`
- `MENU#<day>`
- `PLAN#<YYYY-MM-DD>`

Menu audit aur food estimate caching details ke liye [backend/README.md](backend/README.md) dekhein.

## Mobile design

- Warm cream base: `#F8F3EF`
- Phase-tinted drifting aura blobs
- Frosted glass cards
- Instrument Serif headings with italic accents
- Plus Jakarta Sans body text
- Thin Ionicons aur deep plum pill buttons
- Soft enter, press aur tab transitions

Shared UI [mobile/src/components/ui.tsx](mobile/src/components/ui.tsx) aur theme [mobile/src/lib/theme.ts](mobile/src/lib/theme.ts) mein hai.

## Local setup

### Requirements

- Node.js 22+
- npm
- Expo Go for phone testing
- AWS CLI aur SAM CLI optional: sirf AWS deploy ke liye

### 1. Backend start

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Ye start karta hai:

- API: `http://localhost:4000`
- DynamoDB: `http://localhost:8000`
- Cognito local: `http://localhost:9229`

Data `backend/.local/` mein rahta hai. Local AI disabled hai aur confirmation codes terminal par print hoti hain.

### 2. Mobile start

```bash
cd mobile
npm install
npx expo start --web
```

Phone par test karna ho:

```bash
npx expo start
```

Mac aur phone same Wi-Fi par rakhein, QR code scan karein, aur backend dev host se automatically connect ho jayega.

Release build ke liye `mobile/.env` mein public API URL set karein:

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

Smoke test aur local AWS mode ke liye extra variables `.env.example` aur [backend/README.md](backend/README.md) mein documented hain.

### Mobile

```text
EXPO_PUBLIC_API_URL
```

Ye public value hai. Secrets `.env` mein commit nahi karni hain.

## Checks aur testing

Har backend/mobile change ke baad:

```bash
# backend
cd backend
npm test

# mobile
cd mobile
npx tsc --noEmit
CI=1 npx expo lint
```

Backend tests local in-memory DynamoDB aur Cognito flow cover karte hain.

## AWS deploy

```bash
aws configure
cd backend
sam build
sam deploy
```

Deploy ke baad SAM outputs se:

- `ApiUrl`
- `UserPoolId`
- `UserPoolClientId`
- `MenuScanBucketName`

milenge. `ApiUrl` release mobile env mein set karein aur deployed API check karein:

```bash
cd backend
npm run smoke
```

AWS region aur Bedrock/Textract behavior ke details [backend/README.md](backend/README.md) mein hain.

**Abhi deployed nahi hai.** AWS deployment ke liye owner ko apna AWS login aur approved configure/deploy process use karna hai.

## API overview

| Method | Route | Purpose |
|---|---|---|
| `GET /api/auth/me` | Auth | Current user/profile |
| `GET / PUT /api/profile` | Profile | Profile aur onboarding |
| `GET /api/cycle/status` | Cycle | Current phase/day |
| `GET / POST /api/cycle/periods` | Period | Period history/list/save |
| `GET / PUT / DELETE /api/logs/:date` | Check-in | Daily log |
| `GET / PUT /api/menu` | Menu | Weekly menu |
| `POST /api/menu/analyze` | Menu | Nutrition aur dish swaps |
| `POST /api/menu/scan/upload-url` | Menu scan | Presigned photo upload URL |
| `POST /api/menu/scan` | Menu scan | Weekly timetable draft |
| `POST / GET /api/plans/today` | Plan | Create/get today's plan |
| `PATCH /api/plans/:date/tasks/:key` | Plan | Tick/untick task |
| `PUT /api/plans/today/budget` | Budget | Today's budget update |

Full route list aur payloads ke liye [backend/README.md](backend/README.md) dekhein.

## Release status

Ready:

- Mobile app structure aur branded assets
- Android package: `com.catamenia.app`
- iOS bundle identifier: `com.catamenia.app`
- AWS SAM infrastructure
- Local backend/mobile development

AWS/APK release ke baad pending:

1. `aws configure`
2. `sam build && sam deploy`
3. `EXPO_PUBLIC_API_URL` set karna
4. `eas.json` preview profile add karna
5. EAS project initialize aur APK build karna
6. 50 se zyada daily sign-up emails ke liye SES configure karna

## Safety

Catamenia lifestyle prevention aur education ke liye hai. Ye medical diagnosis, treatment ya urgent care ka replacement nahi hai.
