# Apex Coach

## Forma development branch

The supported app targets are Android and iOS. Web is experimental and requires separate browser storage and bundling work. The responsive test harness uses mock services and SQLite in memory. Its results do not establish browser compatibility.

Choose **English** or **Türkçe** on the sign-in and sign-up screens or in **Profile → Preferences → Language**. The preference is stored on this device, independent of the account. On first launch, a Turkish device locale selects Turkish. Other locales select English. Changing languages preserves user notes, saved workout names and chat history. Both languages include offline exercise guides.

This checkout includes the [implementation plan and verification log](docs/uygulama/README.md) for the [original audit](docs/audit/README.md). The TestFlight link below refers to the existing distribution. These changes have not been deployed.

Use Node 24 and Python 3.10+ for local checks. Run `npm ci` and `npm run check`. Run `bash mvnw test` from `backend` with JDK 21 and a **disposable PostgreSQL 17 database**. The CI workflow shows the environment variables. Flyway will migrate the connected database through V20. Back up existing data and rehearse on a copy before a rollout. Upgrade the server before connecting a new client.


![Status](https://img.shields.io/badge/status-TestFlight-brightgreen) ![Platform](https://img.shields.io/badge/platform-iOS-lightgrey) ![License](https://img.shields.io/badge/license-MIT-blue) ![Tests](https://img.shields.io/badge/tests-44%20passing-success)

> An offline-first, RPE-driven training app with built-in AI coaching for serious weightlifters.

## Try It

**Available on TestFlight — no invite needed.**

[![Download on TestFlight](https://img.shields.io/badge/TestFlight-Join%20Beta-0A84FF?style=for-the-badge&logo=apple&logoColor=white)](https://testflight.apple.com/join/FcvadCz1)

---

## Screenshots from the previous release

<table>
  <tr>
    <td align="center"><img src="assets/screenshots/homeScreen.png" width="220"/><br/><sub>Dashboard</sub></td>
    <td align="center"><img src="assets/screenshots/IMG_7280-portrait.png" width="220"/><br/><sub>Active Workout</sub></td>
    <td align="center"><img src="assets/screenshots/AI_screen.png" width="220"/><br/><sub>Apex AI</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/screenshots/IMG_7279-portrait.png" width="220"/><br/><sub>Analyse</sub></td>
    <td align="center"><img src="assets/screenshots/IMG_2CC34E3B6F2B-1-portrait.png" width="220"/><br/><sub>Muscle Split</sub></td>
    <td align="center"><img src="assets/screenshots/IMG_1EBA598DC603-1-portrait.png" width="220"/><br/><sub>Exercise Detail</sub></td>
  </tr>
</table>

---

## Forma features

| Feature | Behavior |
|---|---|
| Workout logging | Manual set confirmation, draft recovery, unit-aware loads, assisted and bodyweight sets, time, carry distance, cardio and intervals |
| Catalog | 190 offline guides and measurement profiles. User exercises are scoped to an account. Guide review by an exercise specialist remains open. |
| Plans | Targets survive template changes. Locked movements can be retained in a one-time shorter plan. |
| Progress | Compare matching sessions and stations. Open a record or suggestion to inspect its source set. |
| Reminders | Select days and quiet hours. Scheduling depends on system permission. |
| Account | Scoped SQLite, local cleanup and retryable remote deletion. Keep unknown legacy data isolated until ownership is proven. |

## Tech Stack

### Frontend

| Layer | Technology |
|---|---|
| Framework | React Native + Expo |
| Language | TypeScript |
| Styling | NativeWind (Tailwind CSS) + StyleSheet |
| Local Database | SQLite via `expo-sqlite` |
| State Management | Zustand (persisted via AsyncStorage) |
| Navigation | Expo Router (file-based) |
| Auth | Supabase JS (`@supabase/supabase-js`) |
| Charts | react-native-gifted-charts + react-native-svg |
| Body Map | react-native-body-highlighter (SVG muscle anatomy) |
| Notifications | expo-notifications (local scheduled) |
| Font | Outfit (Google Fonts via `@expo-google-fonts`) |

### Backend

| Layer | Technology |
|---|---|
| Framework | Spring Boot 4.0.3 |
| Language | Java 21 |
| Database | PostgreSQL 17 (Docker local / Supabase prod) |
| ORM | Spring Data JPA + Hibernate 7 |
| Migrations | Flyway (V1–V20) |
| Auth | Supabase Auth (JWT) + Spring Security OAuth2 Resource Server |
| AI | Gemini 2.5 Flash Lite (via REST — no SDK) |
| Validation | Jakarta Bean Validation |
| Testing | JUnit 5 + Mockito + Spring MockMvc (44 tests) |
| Deployment | Render (Docker) |
| Uptime | UptimeRobot (5-min pings to keep free tier alive) |

---

## Architecture

```
┌──────────────────────────┐         ┌──────────────────────────┐
│    React Native App      │  HTTP   │    Spring Boot 4 API     │
│    (Expo / TypeScript)   ├────────►│    (Java 21)             │
│                          │  JSON   │                          │
│  SQLite (local-first)    │◄────────┤  PostgreSQL 17           │
│  Zustand (state)         │         │  (Supabase managed)      │
└──────────┬───────────────┘         └──────────┬───────────────┘
           │                                    │
           │  Auth (JWT)                        │ Gemini REST API
           ▼                                    ▼
┌──────────────────────────┐         ┌──────────────────────────┐
│       Supabase           │         │   Google Gemini 2.5      │
│  - Auth (email/password) │         │   Flash Lite             │
│  - PostgreSQL (prod DB)  │         │  (training context +     │
│  - Session persistence   │         │   conversation history)  │
└──────────────────────────┘         └──────────────────────────┘
```

### Sync strategy

A confirmed session and its pending write are stored in one SQLite transaction. The client reuses identifiers when a response is lost. Deletions are fetched before workout pages. Templates, custom exercises and daily measurements use server revisions. Conflicts are reviewed under Profile. Update the API first and prevent clients without version support from concurrently editing the same records during rollout.

### Coach data sharing

Local suggestions run on the device. Remote chat sends the current message to the API and its configured model provider. Prior conversation is optional and bounded to 12 messages, each up to 2,000 characters. Training is opt-in with a preview. If the preview changes, the server requests a new confirmation. The API keeps a replayable answer for about 24 hours per user and request ID. Review provider terms before enabling the service. Local chat and drafts are account-specific.

### Backend Package Structure

```
com.apexcoach.api
├── config/          # SecurityConfig, CorsConfig, GeminiConfig
├── controller/      # REST endpoints (@RestController)
├── service/         # Business logic, GeminiService, AiCoachService, TrainingContextService
├── repository/      # Spring Data JPA interfaces
├── entity/          # JPA entities + enums
├── dto/             # Request/Response records with validation
└── exception/       # @ControllerAdvice global error handling

src/test/
├── service/
│   ├── WorkoutServiceTest       # Volume calc, RPE, ownership checks (7 tests)
│   └── PersonalRecordServiceTest # Source records and estimates (6 tests)
└── controller/
    └── WorkoutControllerTest    # MockMvc slice — CRUD + validation (6 tests)
```

### Selected API endpoints

All endpoints (except exercises and health) are user-scoped via JWT.

```
GET    /api/v1/health                   Health check

GET    /api/v1/exercises                List exercises (filterable: name, muscleGroup, equipment)
GET    /api/v1/exercises/{id}           Exercise detail
PUT    /api/v1/exercises/{id}           Create or update a personal exercise
PUT    /api/v1/exercises/{id}/feedback  Report a catalog issue

POST   /api/v1/workouts                 Save workout session (nested: session → logs → sets)
GET    /api/v1/workouts                 History (paginated)
GET    /api/v1/workouts/{id}            Session detail with full set data
DELETE /api/v1/workouts/{id}            Delete session

GET    /api/v1/templates                List workout plans
POST   /api/v1/templates                Create workout plan
PUT    /api/v1/templates/{id}           Update workout plan
DELETE /api/v1/templates/{id}           Delete workout plan

GET    /api/v1/records                  All personal records for current user
GET    /api/v1/records/{exerciseId}     Personal record for exercise (max weight, est. 1RM via Epley)

POST   /api/v1/body-weight              Log body weight
GET    /api/v1/body-weight              Body weight history

GET    /api/v1/ai/preview               Inspect the training summary
POST   /api/v1/ai/chat                  AI chat (message + conversation history)
POST   /api/v1/ai/insights              AI training insights (day range)

DELETE /api/v1/user/me                  Request account deletion
```

---

## Project Structure

```
apex-coach/
├── app/                              # Expo Router — file-based navigation
│   ├── _layout.tsx                   # Root layout — auth gate, sync chain, onboarding, notifications
│   ├── (auth)/                       # Auth screens (login, signup)
│   │   ├── login.tsx
│   │   └── signup.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx               # Tab bar (BlurView glass, floating center AI button)
│   │   ├── index.tsx                 # Dashboard — last workout, weekly calendar, start button
│   │   ├── workout.tsx               # Workout tab — active session, plans, featured programs
│   │   ├── coach.tsx                 # Apex AI — chat UI, quick actions, conversation history
│   │   ├── analyse.tsx               # Analyse — body heat map + tappable stat cards + history
│   │   └── profile.tsx               # Profile — preferences, workout plans, stats, sign out
│   ├── analyse/
│   │   ├── _layout.tsx               # Stack layout for detail screens
│   │   ├── volume.tsx                # Volume Trend detail — bar chart + summary stats
│   │   └── muscle-split.tsx          # Muscle Split detail — radar chart + ranked breakdown
│   ├── featured-plan/
│   │   ├── _layout.tsx               # Stack layout for featured plan screens
│   │   └── [id].tsx                  # Featured plan detail — sessions, exercises, add to plans
│   ├── records.tsx                   # Personal records — Est. 1RM (Epley), best set per exercise
│   ├── workout/[sessionId].tsx       # Session detail view
│   └── template/
│       ├── create.tsx                # Create workout plan
│       └── [templateId].tsx          # Edit workout plan
│
├── src/
│   ├── components/
│   │   ├── workout/                  # ExercisePickerModal, StartWorkoutModal, RPESelector, ExerciseCard
│   │   ├── charts/                   # SpiderChart (SVG radar), VolumeBarChart (gifted-charts)
│   │   └── layout/                   # AnimatedBackground, OnboardingModal
│   ├── hooks/                        # useWorkoutSession, useProgressiveOverload
│   ├── lib/
│   │   └── supabase.ts               # Supabase client singleton (AsyncStorage adapter)
│   ├── services/
│   │   ├── storage/                  # SQLite CRUD: workoutStorage, exerciseStorage, templateStorage, chatStorage
│   │   ├── analytics/                # computeAnalytics.ts — weekly volume, muscle split, body heatmap
│   │   ├── notifications/            # workoutReminder.ts — weekly reminders and quiet hours
│   │   └── api/                      # client.ts (Bearer JWT), workoutApi, templateApi, exerciseApi, aiApi
│   ├── store/                        # Zustand: workoutStore, userStore, authStore
│   ├── types/                        # Strict interfaces: exercise.types, workout.types, chat.types
│   └── utils/                        # rpeCalculator (Epley), progressionLogic, formatters
│
├── .env                              # Environment variables (not committed)
│
└── backend/                          # Spring Boot 4 API
    ├── docker-compose.yml            # PostgreSQL 17 + pgAdmin (local dev)
    ├── Dockerfile                    # Production container (Render)
    ├── pom.xml                       # Maven — Spring Boot 4.0.3, Java 21
    └── src/
        ├── main/java/com/apexcoach/api/
        │   ├── config/               # Security, CORS, GeminiConfig (RestClient bean)
        │   ├── controller/           # REST controllers (workout, template, exercise, record, AI, user)
        │   ├── service/              # Business logic, GeminiService, AiCoachService, TrainingContextService
        │   ├── repository/           # JPA repositories
        │   ├── entity/               # JPA entities + enums
        │   ├── dto/                  # Request/Response DTOs
        │   └── exception/            # Global exception handler + Gemini exceptions
        ├── main/resources/
        │   ├── application.yml       # Base config (Gemini model, rate limit)
        │   ├── application-dev.yml   # Local DB (Docker) — not committed
        │   ├── application-prod.yml  # Supabase prod (env vars)
        │   └── db/migration/         # Flyway SQL migrations (V1–V20)
        └── test/java/com/apexcoach/api/
            ├── service/              # WorkoutServiceTest, PersonalRecordServiceTest
            └── controller/           # WorkoutControllerTest (MockMvc)
```

---

## Getting Started

### Frontend

**Prerequisites:** Node.js 24, Expo Go app on your device or simulator.

```bash
git clone https://github.com/alpgi1/apex-coach.git
cd apex-coach
npm ci
```

Create a `.env` file in the project root:

```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
EXPO_PUBLIC_API_BASE_URL=your_backend_url
```

```bash
npx expo start
```

Scan the QR code with Expo Go (iOS) or the Camera app (Android).

### Backend

**Prerequisites:** Java 21+, Docker Desktop.

```bash
cd backend

# Start PostgreSQL
docker compose up -d

# Run the API (dev profile active by default)
./mvnw spring-boot:run

# Health check
curl http://localhost:8080/api/v1/health

# Run tests
./mvnw test
```

Set `GEMINI_API_KEY` in your environment or `application-dev.yml` to enable the AI coach locally.

**pgAdmin:** http://localhost:5050 (admin@apexcoach.com / admin)

---

## Release review

The current implementation status, mobile and server test results, migration precautions and remaining device checks are in the [Turkish verification report](docs/uygulama/README.md). The original product findings remain in the [audit](docs/audit/README.md). Screenshots from the new flows are in [the verification gallery](docs/uygulama/ekranlar).
