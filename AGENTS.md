This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## WE Gold Organizer — project-specific rules

- Before implementing or changing any UI, always inspect the Figma design with the `figma` MCP `get_figma_data` tool using fileKey `oqy2OdMjA1U9GoLxragi6M` from https://www.figma.com/make/oqy2OdMjA1U9GoLxragi6M/WE-Gold-Organizer?p=f&t=f7DPpJ71UlHNsAB2-0. If that tool reports `File type not supported by this endpoint`, note the limitation and use the published Make preview as the visual reference.
- Use the eye-comfort dark theme everywhere:
  - background `#0E0D13`
  - cards `#171520`
  - card headers `#1E1B2B`
  - borders `#262335`
  - purple `#8B5CF6`
  - gold `#EAB308`
  - primary text `#F5F3FF`
  - muted text `#9E98B3`
- On the outer `Home` profile cards, show compact linear progress bars for data/minutes/slots (`src/components/LinearProgressBar.tsx`). Inside `Profile Home`, show the three large SVG semi-circle gauges for `DATA`, `MINUTES`, and `SLOTS` (`src/components/SemiCircleGauge.tsx`).
- Show one classification pill per customer/profile. For `Lead` cards, show source, notes, and a `Convert` button instead of plan/payment status.
- The backend lives at `../we-gold-backend`. Use `http://10.0.2.2:8000` on Android and `http://localhost:8000` on iOS/Web. Keep all request/response types in `src/types/api.ts` aligned with that backend's controllers and DTOs, and route all HTTP through `src/services/api.ts`.
