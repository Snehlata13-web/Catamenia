# Catamenia mobile app

The Expo (React Native) app for Catamenia: a daily hormone-health coach for Indian women. It runs on Android and iOS
from one codebase. You sign in with Amazon Cognito (email + 6-digit code), and the app talks to the Express backend in
`../backend` (on AWS Lambda once deployed).

## Screens
- **Welcome, sign up, sign in:** Cognito email + password login; sign-up asks for the 6-digit code from the email.
- **Onboarding (6 steps):** health signs, last period, food, budget, workout, about you.
- **Today:** week strip, cycle ring, today's insight, progress and streak, the meal check ("kya khayein, kya avoid
  karein"), add-ons under your budget with ₹ prices, a workout for your phase, tonight's sleep fix, and safety alerts.
- **Cycle:** cycle ring, month calendar showing logged, predicted and fertile days, a guide to the four phases, and
  period history.
- **Menu:** mess or home menu for every day or for each weekday, with quick-add chips and "Scan menu photo"
  (camera or gallery; weekly timetables fill each visible day's editor for review and saving).
- **You:** profile stats and settings for each section, morning reminders (installed app only), sign out, delete account.
- **Daily check-in (the + button):** sleep, bedtime, energy, stress, symptoms, movement and water. It rebuilds today's plan.
- **Log period:** pick start and end dates on the calendar, plus flow.

## Run it on your phone
1. Install **Expo Go** on your phone and connect the phone and your Mac to the same Wi-Fi.
2. Start the backend in one terminal: `cd backend && npm run dev`.
3. Start the app in another terminal: `cd mobile && npx expo start`, then scan the QR code with Expo Go
   (Android) or the Camera app (iPhone).

The app finds the backend automatically at `http://<your Mac's Wi-Fi IP>:4000/api`. To use a different address, set
`EXPO_PUBLIC_API_URL` in `mobile/.env`.

`mobile/.env` needs nothing in development. Release builds need `EXPO_PUBLIC_API_URL` (the `ApiUrl` output of
`sam deploy`); the Cognito settings come from the API. Push reminders need a real build with an EAS project id.

## Checks
```bash
npx tsc --noEmit
npx expo lint
```

## Design
Dreamy editorial wellness look. A warm cream base sits under slowly drifting pastel "aura" blobs, tinted by the current
cycle phase. Cards are frosted glass. Headlines use Instrument Serif (with italic accents) and body text uses
Plus Jakarta Sans. Icons are thin outlines, and buttons are deep plum pills.

Today keeps a short list of rituals (Nourish, Add-ons, Move, Rest). Each one opens a frosted bottom sheet with the
details. Tokens live in `src/lib/theme.ts` and shared components in `src/components/`. Motion uses Reanimated: a
breathing cycle ring, drifting aura, soft staggered entrances, sliding steps, springy presses and an animated tab bar.
