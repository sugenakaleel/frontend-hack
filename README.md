# TawteenPro (Career Compass UAE) — Native Mobile Application

Native Android and iOS mobile application for **TawteenPro** (Career Compass UAE), built with **Expo SDK 58**, **React Native 0.88**, **TypeScript 6.0 (strict mode)**, **Expo Router**, **Firebase Authentication**, and the deployed **FastAPI Cloud Run** backend.

> **Current scope:** Native authentication, onboarding, dashboard/opportunity discovery, learning routes and profile management are implemented. The larger personalized Explore intelligence and continuously deployed monitoring specification remains a separate, unfinished phase.

### Android owner console

On Android, an authenticated Google account with the server-granted admin role opens the read-only owner console instead of student onboarding or home. The backend verifies access on each dashboard request. Overview, Users, Courses, Analytics, and AI Agents use stored account, onboarding, study journey, and AI Coach exchange records; the list views are paginated. Tap a user for account setup, sign-in, course progress, and AI Coach usage totals. AI Agents reports saved coaching exchanges, current plan-generation failures, and interview activity. Private messages, files, recordings, and provider-health estimates are not shown. Sign out from the console to switch accounts.

### First visit and personalised workspace

The first visit to the signed-in workspace on a device offers a four-step English or Arabic guide. Skip or finish it to dismiss it for that account; replay it from Settings. The guide is optional. Education level and career interests are still mandatory in voice and manual onboarding. Masari does not use age as a substitute for a qualification.

Home and Explore filter recommendations for the saved educational stage, including specialist results. General opportunities without a clear stage restriction can still appear. A match is not an official eligibility decision. Previously saved items remain available even if the profile changes. Learning prepares up to three editable course outlines from the student's selected roles, interests and goals; reviewing a suggestion does not enrol the student or start paid generation.

### Sidebar practice and task tools

Workplace Experience Lab offers three workplace decisions with feedback. Career Play runs a three-question quiz with a score and replay. Rewards shows practice badges earned by finishing the scenarios, completing a quiz, or scoring a perfect round. Virtual Workspace lets students add, check off, reopen and remove personal tasks. Practice progress and tasks are saved separately for each signed-in account on this device, not synced to other devices. All four destinations are available from the sidebar and workspace search.

### Student workflows in the mobile app

- **Learning → Free lesson** opens a bilingual, offline lesson with an interactive knowledge check. **Learning paths** opens career recommendations and lets students create a path and update topic progress. **AI Lecture Studio** lets students save a draft, confirm generation, follow the job and open available artifacts through the native share sheet.
- **Applications** lets students start tracking a saved opportunity and update its stage. These are student-maintained records, not submissions to employers. **Watch latest matches** refreshes the existing matched feed while this screen is open; it does not run paid specialist searches. Backend source ingestion is a separate scheduled operation.
- **Nafis** displays verified programme records and links to official applications where the backend supplies an active intake. The official portal handles eligibility and submission.
- **Career Branding → CV → Create your PDF CV** builds an A4 CV from saved profile details; no existing CV upload is needed. Select Classic, Modern, or Portrait and review the content before exporting. Only Portrait offers a photo picker; switching to another layout removes the photo. The photo is sent to Masari only when exporting, not saved to the profile. On web, download the PDF; on Android, choose a destination in the share sheet. On Android, **+ → Create CV** opens the same builder directly. Both platforms also offer **Create CV** in profile documents. Choose **From saved profile** or **Tailor an uploaded CV**. Both PDF paths offer the same templates, optional portrait, and **Edit CV content** controls for name, contacts and sections. Edits apply to the current export, not the saved profile, source document or original DOCX version. Existing document tools still provide ATS feedback, evidence review, job-description matching, version history, and PDF/DOCX export of tailored versions. **Portfolio** exports a private text file; it does not publish a website.
- **Skill Retention** lets students schedule reviews of completed lessons. **Settings → Reminders on this device** configures review alerts and deadline notices for saved opportunities. Native alerts require device permission; schedules are scoped to the signed-in account. On the web, settings and lesson schedules are local to the student in this browser. Alerts are off by default and require notification permission on HTTPS or localhost in a browser supporting page notifications. Keep the signed-in tab open: suspended tabs may delay or miss alerts, and closing the tab stops delivery. On sign-in, future reminders are scheduled again; missed alerts are not replayed. No cloud push service is used.

### Light workspace and onboarding

Home, Explore, Learning, and Profile use a shared light palette and a labeled Create action. After sign-in, an incomplete profile opens voice onboarding directly, without a setup-method menu. Microphone access still requires device permission, and students can switch to typing. New students hear a brief introduction in the selected language; returning students resume from missing details. Masari asks one question at a time and explains how education and career interests help tailor learning and suggest relevant opportunities, including Nafis programmes. Suggestions are not eligibility decisions. Optional work history, skills and documents remain in Profile.

### Specialist discovery in Explore

**Find matches** runs a single authenticated `POST /api/v1/explore/research` without uploading profile details or CV files from the device. Opening Explore, filtering and pulling to refresh never run a specialist search. When matches arrive, **Specialist matches** opens automatically, including verified results from a partial search. If none are available, the regular feed stays visible. The regular feed and Saved remain separate. Match reasons explain relevance, not eligibility; an official programme page is not necessarily an open application.

### Career guidance

Students can ask in Arabic or English and specify a different reply language. Attach a reference or take a photo, confirm sharing, then ask a question about it. References remain in that conversation until removed. The career explorer saves mind maps, role comparisons, checklists and optional Gemini illustrations. History supports search, rename, delete, and editing remembered preferences. Live vacancy searches and Nafis answers depend on the configured backend and evidence providers.

Tap **+ → Chat for guidance**, or hold **+** for hands-free guidance. In the chat composer, tap **+** for attachments or tap the waveform next to an empty draft to start live voice. During a call, **Type** returns to the text composer, the microphone toggles mute, and **×** returns to the conversation. Releasing the button does not stop the microphone. Switch to text to read the transcript or continue typing in the same thread. **History** belongs to the signed-in account, not the device.

### Live Interview Studio

Tap **+ → Start interview**, choose a role and optional CV evidence, review consent, then enter the call. The interviewer speaks by voice; the video tile is your own preview. Start the microphone to hear the opening question and reply aloud. There is no typed answer or submit step in the call. Leave and rejoin through **My interviews**, where completed answers, feedback and coaching remain available. Use a compatible mobile build or a supported browser on HTTPS, allow microphone access, and connect to a backend with live audio enabled. An unavailable provider is not simulated.

On web and Android, the live call asks for camera access and shows the student's front-camera view while either person is speaking. **Turn camera off** or deny permission to continue by voice alone. Leaving the call or backgrounding it releases the camera. Video is neither uploaded nor recorded; requesting framing or lighting advice shares one still only after separate consent. Camera input is not part of interview scoring.

### Profile reliability and responsive presentation

- Profile edits send changed fields only, including explicit `clear_fields` for removals. Autosave, explicit saves and persisted photo changes share an ordered mutation queue. Invalid graduation years and incomplete experience rows remain editable rather than being silently dropped.
- Closing the profile editor while dirty or saving shows guidance; switching workspace tabs preserves the mounted editor. About Me does not replace newer typing with an older save response.
- Home's résumé shortcut opens **Profile → Documents** directly. The picker opens before age/consent is requested; review, retry and upload feedback appear beside the selected file. Overview and Career are separate sections. Workspace tabs mount on first visit and retain local edits and scroll position when hidden; switching tabs does not refetch the dashboard.
- Résumé uploads require the student's actual age and explicit storage consent, plus guardian consent below 18. PDF/DOCX files are limited to 5 MiB. The ten-document profile limit counts attached IDs only. Uploading a résumé preserves existing links without attaching other files from the account’s document library. If linking fails after upload, retrying the selection reuses the stored file. Backend attachment routes check document ownership.
- Camera and photo-library images use the same review flow. Keep the original or opt in to a gentle server-side lighting adjustment. No generative model retouches faces, changes clothing or replaces the background. Compare the two versions before saving.
- Explore renders opportunity cards in small batches as you scroll rather than mounting the entire feed on the first tap. Shared controls support wrapping labels; dashboard/profile content has a tablet-width limit, refreshed surfaces and spacing. Profile contact, photo and biography changes no longer trigger unrelated recommendation requests.
- Explore and Home display the same verified, profile-matched feed; unrelated general catalogue records are never used as a fallback. Saved items have independent loading/error handling. Career, experience and résumé-link changes invalidate recommendations; stale profile reads and superseded feed/learning responses cannot overwrite newer saves.
- Uploading documents blocks section/editor changes until attachment finishes. Pull-to-refresh is disabled during editing so a reload cannot replace the active draft. Regression tests exercise real service/store logic with native filesystem/network boundaries replaced, including out-of-order responses and PDF/DOCX filenames and consent.
- Automated checks: `npm run typecheck`, `npm run lint`, `npm test`. Backend profile/photo tests use `python -m unittest discover -s tests -p test_masari_phase2_onboarding.py` and the equivalent `test_masari_phase3_photo_and_onboarding.py` selector from the repository root.
- Native image picking, keyboard behaviour, navigation guards and upload transport still require Android/iOS device acceptance. Automated local checks do not establish deployed or device readiness. No cloud deployment or recurring monitoring is performed by these changes.

---

## Learning courses (local implementation)

In Learning, **Create course** opens the planning form. Existing journeys appear as courses. Each course opens on **Curriculum**, with its generated modules, weekly tasks, skill targets and completion history. Finish the required weekly tasks to earn course-completion evidence in Skills Passport. This is not an independently verified qualification.

**Chat** stays with the authenticated course or selected lesson. **Course Studio** always uses the complete generated curriculum and every released weekly plan, in order, for all eleven tools. It shows the source counts before generation. Weeks that have not been released are not invented. Use **Create a study resource** from a lesson for lesson-only materials. Existing saved materials are not regenerated. Paid provider-backed generation requires confirmation. Audio overviews use device speech and include a transcript; the native app must be rebuilt with the speech module. The matching backend is required; this change is not a deployment.

### Web journey resources

Select **Generate My Learning Journey** to choose resources. All Studio formats start selected; remove any format, or remove all to create only the journey. Each selected format is requested once for the whole course when its curriculum is ready. Keep the journey open or return to it in the same tab to resume. The progress panel can retry failed formats; saved resources appear in Studio.

### Existing learning features

Learning opens with a contextual resume action based on the student's saved journey and last visited lesson. Lessons have separate reading, study tools, and reference views. The Study library groups saved outputs by journey and lesson, and Back returns to the originating viewer. The labeled Create menu opens interviews, guidance, or plan setup. The Skills Passport card in the Learning tab shows current active skills with evidence counts, career-associated targets absent from the active passport, and goals grouped by study journey. Missing evidence is not proof of missing ability. Setup supports custom goals, proficiency, tools, multiple focus areas, daily time and instructions; generation starts after review. Each detail view shows its current week, expandable curriculum, topic study tools and historical materials. Generated resource names open a separate screen from either a lesson or its history. Flashcards reveal one answer at a time, mind maps group examples under their concepts, and notes, exercises, projects and quizzes have layouts specific to their content. PDF and PowerPoint files use the device’s file viewer; videos show generation status and play on the resource screen when ready. All requests use the authenticated API client and owner-specific query keys. These routes require the matching updated backend; they are not part of the earlier Cloud Run revision.

## Browser presentation

Explore → All combines career matches with verified, profile-relevant listings from Nafis Navigator. The Nafis filter identifies Nafis programmes; university listings keep their actual provider. Home previews up to three matches. Recurring listings link to official information and are not presented as open applications.

The [screen-by-screen web plan](../docs/web-screen-plan.md) maps each student task to its browser layout. The browser has a separate light career-workspace design with teal accents, desktop typography, task-specific content widths, web forms, profile sections, feedback states and record layouts. Browser-only `styles/tokens.web.ts` gives retained tool screens the same visual system without changing native tokens or business logic.

`SiteFrame.web.tsx` is the only web navigation owner. Its single searchable sidebar contains Overview, Discover opportunities, My learning, My profile and the tool directory; there is no second sidebar, mobile drawer, top tab bar or bottom navigation. Below 1000px, Navigation opens the same sidebar; Escape closes it. English and Arabic share logical-direction layouts. Home uses a desktop dashboard, Explore has horizontal filters and detailed opportunity dialogs, and Learning uses a course workspace. Tabs preserve visited content and hide inactive panes from keyboard and assistive technology. Opportunity data, bookmarks, research, lessons, profile editing and auth still use existing services and stores.

Welcome and sign-in have distinct responsive web compositions; the public lesson has a reading layout and an interactive knowledge check. The header uses the existing Masari app logo, and sign-in/practice use the existing mascot. Optimized browser-only copies (`public/masari-logo.png`, 128px; `public/masari-companion.png`, 480px) leave the original native assets untouched. The local UAE coastal illustration appears in sign-in, welcome, the dashboard and the sample lesson. No remote design assets or additional dependencies are required. Expo selects `.web.tsx` and `.web.ts` variants only in browser builds; Android/iOS components remain unchanged. Focused web navigation regression checks are in `tests/webWorkspace.test.ts`. Signed-in end-to-end acceptance still requires a real test account; component fixtures are not live-account verification.

### Before filming (web and Android)

Sign in with a dedicated demo account. Rehearse opening its dashboard, an existing course, and a saved lesson or material. Record only after verifying that the account’s content loads on the target device. Skip **Demo Preview**, **(Sample)**, the public sample lesson, and **Coming soon** features; keep their labels intact and never present fixtures as live results.

If showing generation, explain the resource or lecture allowance prompt and let the presenter confirm or cancel. Live provider usage is billed to the configured cloud project; this confirmation is not a student checkout. Do not quote an unverified price or promise free access. If student billing is introduced, show the actual price and currency before asking for separate payment consent.

Explore on both platforms shows a mix of profile-ranked matches, with filters for hackathons, training, research, events and volunteering in addition to jobs. Nafis Navigator programmes have a separate source and keep their verified intake status. When tailoring a CV, combine the selected uploaded version with saved profile sections or keep uploaded sections only. Review and edit before exporting.

On phone-width web screens the brand bar is 52 px high. Navigation, notifications and creating a learning plan use labeled icon buttons, and the page title sits alongside its actions. Decorative dashboard and sample-lesson artwork is hidden on small screens. Android uses a compact shared page header without reducing the action targets.

## Public web staging

[Open Masari Web](https://masari-web-staging-vz6ypnlarq-ue.a.run.app) or [try the sample lesson](https://masari-web-staging-vz6ypnlarq-ue.a.run.app/sample-lesson). The `masari-web-staging` Cloud Run service in `us-east1` serves a standalone production web export built with `EXPO_PUBLIC_SAME_ORIGIN_API=1`. Its [web server configuration](../deploy/web.conf) forwards `/api/` to the existing backend; authenticated requests use the student's token. Staging connects to the real backend, not a sandbox database. The [frontend container](../deploy/Dockerfile.web) build context contains only `Dockerfile`, `web.conf`, and the exported `site/` directory. Do not use the repository root or the backend deployment script to publish the website.

## Testing the browser version

From this directory, with Node 24 and the project's public Firebase and API settings in `.env.local`, run `npm ci` followed by `npm run preview:web`. Open **http://localhost:4173** on the same computer. This command exports the browser app and serves only the generated assets. It forwards `/api/` to the configured HTTPS Masari API, without changing backend authentication or CORS. Stop it with Ctrl+C. For a no-account test, visit `/sample-lesson` and answer its knowledge check.

The web workspace silently creates a separate Firebase guest session per visitor. Enable **Anonymous** in Firebase Authentication, authorize the web origin, and set `WEB_STUDENT_DEMO_ENABLED=true` on the demo API deployment (`AUTH_MODE=firebase`). Keep the flag off on deployments that do not offer public agent access. Budget and rate-limit the demo deployment before sharing it. Reloading the tab resumes its session. The first bootstrap saves a fictional Dubai Grade 12 science student; later visits preserve edits. Explore and agents use the ordinary profile, live APIs and configured providers, not fixtures. Native sign-in and onboarding are unchanged. On HTTPS, supported browsers can run microphone interviews and voice guidance, capture a profile or chat photo, and preview the interview camera locally. Sharing one interview still for feedback requires a separate confirmation. Browser calls require the same-origin web gateway. PDFs and generated study videos can be previewed without an external viewer. Review and deadline notifications require permission and an open signed-in tab; closed-app delivery remains mobile-only. The preview does not deploy a public site. For an HTTPS host, use `npm run build:web`, serve `dist` with SPA fallback, and explicitly authorize that host in Firebase and the backend CORS settings.

## 1. Architecture & Technology Stack

- **Runtime & Build Platform:** Expo Managed Workflow (`expo ~58.1.3`), React `19.3.0`, React Native `0.88.2`
- **Targets:** Android, iOS and web (Expo Router with Metro).
- **Language:** TypeScript `~6.0.3` with strict compiler flags (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`)
- **Routing:** File-based routing via **Expo Router** (`expo-router ~58.1.0`, `typedRoutes: true`)
- **State Architecture:**
  - **Server state & API cache:** TanStack Query (`@tanstack/react-query`)
  - **Client UI preferences:** Zustand (`zustand`) backed by `AsyncStorage` strictly for non-sensitive UI settings
  - **Sensitive credentials:** Hardware-backed keychain/keystore storage via `expo-secure-store`

---

## 2. Installed Dependencies & Purpose

### Production Dependencies

| Package | Version | Purpose |
|---|---|---|
| `expo` | `~58.1.3` | Core Expo SDK runtime and native module bridge for Android and iOS. |
| `react` / `react-native` | `19.3.0` / `0.88.2` | Core React and native mobile UI rendering engine (including `I18nManager` for RTL layout control). |
| `expo-router` | `~58.1.0` | Typed file-based navigation foundation for native mobile routes (`app/`). |
| `react-native-safe-area-context` | `~5.11.1` | Hardware notch, status-bar, and gesture-inset safe-area boundaries. |
| `react-native-screens` | `~4.31.0` | Native screen container primitives backing Expo Router transitions. |
| `expo-linking` / `expo-constants` | `~58.0.17` / `~58.0.16` | Deep-link scheme (`careercompass://`) and runtime app manifest metadata. |
| `expo-status-bar` / `expo-splash-screen` | `~58.0.6` / `~58.0.15` | Light/dark adaptive status bar and static `#FFFFFF` native Masari splash screen. |
| `expo-auth-session` / `expo-web-browser` / `expo-crypto` | `~58.0.20` / `~58.1.0` / `~58.0.9` | Native system-browser OAuth 2.0 Authorization Code + PKCE Google Sign-In on Android and iOS. |
| `@tanstack/react-query` | `^5.108.7` | Server-state caching, request deduplication, focus/reconnect refresh, and status-aware retry control. |
| `zustand` | `^5.1.0` | Lightweight client store for non-sensitive UI preferences (`appLanguage`, `themeMode`). |
| `react-hook-form` / `@hookform/resolvers` | `^7.93.0` / `^7.0.14` | Performant uncontrolled mobile form state management with schema resolver integration. |
| `zod` | `^4.6.7` | Runtime validation for environment configuration (`config/env.ts`), form schemas, and API contracts. |
| `firebase` | `^13.5.0` | Firebase JavaScript SDK prepared for future Google Sign-In ID-token authentication with React Native persistent auth (`getReactNativePersistence`). Inactive until public `EXPO_PUBLIC_FIREBASE_*` values are supplied. |
| `expo-secure-store` | `~58.0.4` | Encrypted native Keychain (iOS) / Keystore (Android) storage for sensitive authentication tokens. |
| `@react-native-async-storage/async-storage` | `2.2.0` | Local key-value persistence strictly for non-sensitive preferences (`en`/`ar` UI language, light/dark theme) and Firebase SDK auth persistence adapter. |
| `i18next` / `react-i18next` / `expo-localization` | `^27.2.12` / `^18.0.3` / `~58.0.5` | English (`en`) and Arabic (`ar`) application interface localization and native locale metadata. |
| `@expo/vector-icons` / `expo-font` / `@expo-google-fonts/inter` | `^15.0.2` / `~58.0.12` / `^0.4.2` | Native icon sets and bundled offline `Inter` (`400`/`500`/`600`/`700`) geometric sans-serif typography preventing Android OEM decorative font overrides. |
| `expo-notifications` | `~58.1.11` | Native push and local deadline/reminder notification foundation. |
| `expo-document-picker` | `~58.0.5` | Native PDF/DOCX selection foundation for CVs, transcripts, and certificates. |
| `expo-image-picker` | `~58.0.10` | Camera and photo-library picker foundation for portfolio/evidence images. |
| `expo-file-system` | `~58.0.18` | Sandboxed mobile file downloads/uploads for exported CVs, PDFs, PPTX decks, and audio turns. |
| `expo-video` | `~58.0.14` | Native H.264/AAC MP4 playback foundation for AI Lecture Studio and Topic Video Studio lectures. |

### Development Dependencies

| Package | Version | Purpose |
|---|---|---|
| `typescript` | `~6.0.3` | Static type checker (`npm run typecheck`). |
| `@types/react` / `@types/node` | `~19.3.0` / `^25.0.0` | React and Node test-runner TypeScript definitions. |
| `eslint` / `eslint-config-expo` | `^9.39.5` / `~58.0.4` | Official Expo SDK 58 flat-config ESLint ruleset (`npm run lint`). |

---

## 3. Folder Structure

```text
frontend/
├── app/
│   ├── _layout.tsx         # Root providers, SplashScreen.preventAutoHideAsync(), & init_error gate
│   ├── index.tsx           # Declarative entry gate (/(app) vs /(auth)/login)
│   ├── +not-found.tsx      # Fallback route
│   ├── (auth)/
│   │   ├── _layout.tsx     # Public-only route guard (redirects authenticated users to /(app))
│   │   └── login.tsx       # Masari Google Sign-In screen
│   └── (app)/
│       ├── _layout.tsx     # Protected-only route guard (blocks unauthenticated access)
│       └── index.tsx       # Minimal authenticated home placeholder + Firebase Sign-Out
├── assets/                 # Official Masari icon.png & Mascot_logo_isolated_on_background_ba9d9731.png
├── components/
│   ├── common/             # AppProviders (SafeArea, QueryClient, I18next, AuthProvider, StatusBar)
│   └── ui/                 # Foundational primitives (ScreenContainer, AppText, TouchTarget)
├── config/                 # Zod-validated EXPO_PUBLIC_* environment loader (env.ts)
├── constants/              # Accessible touch-target sizes (44pt/48dp), storage keys, query keys
├── features/
│   └── auth/               # AuthContext, centralized navigationGuard, Masari brand & Google UI components
├── hooks/                  # Theme token resolution, locale/RTL metadata, keyboard state hooks
├── lib/                    # QueryClient factory, i18next setup, I18nManager RTL sync, SecureStore Firebase init
├── locales/                # English (en) and Arabic (ar) translation JSON bundles
├── services/               # Typed Fetch API client, authApi, authController, googleOAuthService, chunked SecureStore
├── store/                  # Zustand UI preferences store (appLanguage, themeMode)
├── styles/                 # Masari forest-green & soft-sage light/dark tokens
├── tests/                  # Automated Node TypeScript test suites (foundation, SecureStore, auth & routing)
├── types/                  # Shared API, auth, localization, asset, and theme TypeScript interfaces
└── utils/                  # Redacted dev-only zero-PII logger and responsive layout helpers
```

---

## 4. Requirements & Installation

- **Node.js:** `>= 20.19.0` (verified on `v24.19.0`)
- **npm:** `>= 10.0.0` (verified on `11.17.0`)
- **Mobile Runtime (no paid developer account required for local development):**
  - **Android:** Android Studio Android Emulator or physical Android device with **Expo Go** / development build
  - **iOS:** Xcode iOS Simulator (macOS) or physical iPhone/iPad with **Expo Go**

```bash
cd frontend
npm install
cp .env.example .env.local
```

> Use `npx expo install <package>` whenever adding Expo-managed native modules so versions stay aligned with Expo SDK 58.

---

## 5. Running the Mobile App

Start the Metro bundler:

```bash
cd frontend
npm start
```

- **Run on Android Emulator or connected USB/wireless-ADB Android device:**
  ```bash
  npx expo run:android --device
  ```
  *(Note on Windows: `plugins/withWindowsCmakePathFix.js` automatically configures Android CMake `buildStagingDirectory` under `${user.home}/.cx/<shortId>` outside OneDrive with `-DCMAKE_OBJECT_PATH_MAX=240` so C++/NDK native modules such as `react-native-worklets`, `react-native-reanimated`, and `react-native-gesture-handler` never exceed Windows' 260-character `MAX_PATH` limit during Ninja builds.)*
- **Run on iOS Simulator (macOS) or scan QR code with Expo Go on iOS:**
  ```bash
  npm run ios
  ```

---

## 6. Environment Variables & Security Boundary

Copy `.env.example` to `.env.local` (which is gitignored) and configure only **public** `EXPO_PUBLIC_*` client values:

- `EXPO_PUBLIC_API_BASE_URL` — Base HTTPS URL of the FastAPI backend (never hardcoded in source code; defaults to unconfigured placeholder so zero accidental live requests occur).
- `EXPO_PUBLIC_API_TIMEOUT_MS` — Default request timeout in milliseconds (`20000`). The initial Google session exchange waits at least 60 seconds to accommodate backend cold starts.
- `EXPO_PUBLIC_APP_ENV` — `development`, `staging`, or `production`.
- `EXPO_PUBLIC_FIREBASE_*` — Public Firebase client identifiers for future Google Sign-In integration (leave blank during foundation setup).

**Strict Security Rules:**
1. Never place Google Cloud service-account JSON keys, private signing secrets, database passwords, or server API keys in `EXPO_PUBLIC_*` variables or anywhere inside `frontend/`.
2. Authentication tokens are stored strictly in `expo-secure-store` (`services/secureTokenStorage.ts` with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`), never in `AsyncStorage`.
3. `utils/logger.ts` redacts `Bearer` headers, JWTs, emails, and UAE phone numbers in development and emits nothing in production.

---

## 7. Masari Assets, Native Splash Screen, Google Sign-In & Backend Auth Contract

### Google Play internal-test bundle (Windows)

Use the HTTPS tester backend and matching Firebase public settings in `.env.local`. From `frontend`, run in PowerShell:

```powershell
$env:NODE_ENV = 'production'
$env:EXPO_PUBLIC_APP_ENV = 'staging'
.\node_modules\.bin\expo.cmd prebuild --platform android --no-install
if ($LASTEXITCODE) { throw 'Prebuild failed' }
Push-Location android
try { .\gradlew.bat :app:bundleRelease --max-workers=2 --no-parallel; if ($LASTEXITCODE) { throw 'Bundle build failed' } } finally { Pop-Location }
..\scripts\sign_play_bundle.ps1 -UnsignedBundle .\android\app\build\outputs\bundle\release\app-release.aab -SignedBundle "$env:USERPROFILE\Downloads\masari-v1.aab"
```

The Gradle release variant is intentionally **unsigned**; only upload the separately signed output. Debug builds retain their developer signer. The signing helper expects `upload.p12` (alias `upload`), its public `upload-cert.pem`, and `password.dpapi` under `%LOCALAPPDATA%\Masari\PlayUpload`. DPAPI requires the original Windows user profile. Back up the keystore **and** its recoverable password separately in secure storage before relying on this key; copying the DPAPI file to a new machine is not a portable backup. Never commit or share the private key or password.

First upload: enable Play App Signing for `ae.masari.mobile`. Register **Play Console → App integrity → App signing key certificate** SHA-1 and SHA-256 in Firebase (not the upload or debug fingerprints). Install through the internal tester link and verify sign-in, onboarding, restart, and native permissions. Increment `android.versionCode` in `app.json` before each subsequent upload.

If Play version code 1 shows “Add the public Firebase and Google OAuth client IDs in .env.local”, the same message was also used for native Google `DEVELOPER_ERROR` (10). For a Play-track install, verify the package and **Play app-signing SHA-1** on the Android OAuth client in the same Google Cloud project as the bundled **Web** client ID. Internal app sharing uses a different signing certificate from an internal testing track. Correcting only the registered certificate does not require rebuilding the app.

### Official Brand Assets (`assets/`)
- `assets/Mascot_logo_isolated_on_background_ba9d9731.png` (`2048×2048`, RGBA transparent PNG, visible content `1492×1663 px` = `72.85%` width × `81.20%` height): Official Masari falcon explorer mascot + dark forest-green `"Masari"` wordmark. Configured as the centered static `#FFFFFF` native splash image (`expo-splash-screen`, `resizeMode: "contain"`, `imageWidth: 140` -> `102×115dp` visible mark centered on `#FFFFFF` in both light and dark OS modes) and rendered as a restrained responsive brand mark (`136–176dp` canvas) on the Login and minimal Home screens.
- `assets/icon.png` (`2048×2048`, opaque PNG): Official square Masari app launcher icon (`ios` & `android.adaptiveIcon`).
- `assets/splash-icon.png` (`1664×1664`, RGBA PNG): 4-view 360-degree character turnaround reference sheet — preserved untouched on disk and intentionally **not** used in app UI or the splash screen.

### Firebase & Google OAuth Owner Configuration Checklist (Required for Live Device Login)
To test live Google Sign-In on a physical device or emulator/simulator against Firebase project `gen-lang-client-07927116-97820` and the deployed Cloud Run backend:
1. **Register Android & iOS Apps in Firebase:**
   - Open **Firebase Console → Project `gen-lang-client-07927116-97820` → Project Settings → Your apps**:
     - Add **Android app** with package name `ae.masari.mobile` and register your debug keystore **SHA-1** and **SHA-256** fingerprints (`keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android`).
     - Add **iOS app** with bundle identifier `ae.masari.mobile`.
     - Add or inspect the **Web app** entry to copy the public `firebaseConfig` fields (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
2. **Copy Public OAuth 2.0 Client IDs into `frontend/.env.local` (never commit `.env.local`):**
   - Open **Google Cloud Console (`gen-lang-client-07927116-97820`) → APIs & Services → Credentials → OAuth 2.0 Client IDs**:
     - `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<Web client ID>.apps.googleusercontent.com`
     - `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=<Android client ID>.apps.googleusercontent.com`
     - `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=<iOS client ID>.apps.googleusercontent.com`
   - **Important for Android System-Browser PKCE Redirects:** In Google Cloud Console, open the **Android OAuth 2.0 Client ID**, expand **Advanced settings**, check **"Enable custom URI scheme"**, and click **Save** so Google allows redirecting back to `com.googleusercontent.apps.<ANDROID_CLIENT_PREFIX>:/oauthredirect`.
   - Both Android (`AndroidManifest.xml` intent filters) and iOS (`ios.infoPlist.CFBundleURLTypes`) reversed client ID URL schemes are pre-configured in `app.json`, and `plugins/withWindowsCmakePathFix.js` automatically signs local Android debug builds with `~/.android/debug.keystore` when present so the APK certificate matches your registered developer SHA-1.
3. **Set Public Cloud Run Backend URL in `frontend/.env.local`:**
   - `EXPO_PUBLIC_API_BASE_URL=https://career-compass-uae-api-vz6ypnlarq-ue.a.run.app`
4. **Build & Run Development Client (required for custom native OAuth redirect schemes `com.googleusercontent.apps.*`):**
   - Android: `npx expo run:android`
   - iOS (macOS): `npx expo run:ios`

### Security, Recoverable Backend Sync & Dev Connectivity Diagnostics
- **Zero Tokens in `AsyncStorage`:** `services/securePersistenceCore.ts` + `services/secureTokenStorage.ts` provide a key-sanitizing, chunked `expo-secure-store` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`) adapter passed directly into Firebase `getReactNativePersistence(...)`, so neither Firebase refresh tokens nor ID tokens ever touch unencrypted `AsyncStorage`.
- **FastAPI Backend Sync & Runtime Schema Validation (`services/authApi.ts`, `services/authSchemas.ts`):**
  - After `signInWithCredential(auth, GoogleAuthProvider.credential(idToken, accessToken))` or startup session restoration, `MasariAuthController` obtains a fresh Firebase ID token, calls `POST /api/v1/auth/google/session` (`201` new user / `200` returning user) with `{ "app_language": "en" | "ar" }`, and validates the response schema and Firebase UID binding with Zod before marking the session authenticated.
  - If Firebase authentication succeeds but the backend is temporarily unreachable, `MasariAuthController` keeps the user on the Login screen (`canRetryBackendSync: true`), allowing one-tap retry via **Continue with Google** without reopening the browser or creating duplicate accounts.
  - On sign-out, `MasariAuthController` calls `POST /api/v1/auth/revoke` (bounded 4s timeout), executes Firebase `signOut`, and wipes all `expo-secure-store` token & persistence chunks even if offline.
- **Development-Only Connectivity Diagnostics (`services/authDiagnostics.ts`):**
  - `runDevAuthAndBackendDiagnostics()` (disabled in production) verifies API URL configuration, HTTPS reachability, `/api/v1/health`, `/api/v1/health/ready`, `/api/v1/openapi.json` route presence (without calling protected session endpoints unauthenticated), Firebase & Google OAuth client IDs, native redirect URI scheme registration, and Firebase project ID alignment (`gen-lang-client-07927116-97820`).

---

## 8. Quality, Test & Diagnostic Commands

```bash
cd frontend
npm test               # Automated Node TypeScript tests (auth, routing, SecureStore, redaction)
npm run typecheck      # Strict TypeScript validation (app + tests)
npm run lint           # ESLint verification (expo lint)
npx expo-doctor        # Expo SDK 58 dependency, schema, and peer-dependency diagnostics
```
