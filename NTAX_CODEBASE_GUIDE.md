# NTAX Codebase Guide

## Who this guide is for

This guide explains the NTAX project for a junior developer, a reviewer, or anyone who can read basic code syntax but does not yet know this codebase.

It answers five questions:

1. What does each important folder contain?
2. What does each important file do?
3. How does the application move from a browser action to backend work and back again?
4. Why are different languages used in different folders?
5. Which files are runtime code, development tooling, generated output, dependencies, or safe archive candidates?

The project is located at:

```text
C:\Users\HomePC\Desktop\Projects\ntax
```

The application is a Nigerian tax intelligence and compliance platform. Its main responsibilities are:

- user registration, login, onboarding, and profile management;
- bank and statement transaction ingestion;
- transaction normalization and tax classification;
- tax obligation, liability, deadline, relief, and notification calculations;
- an AI tax assistant;
- a dashboard and static presentation pages.

The codebase contains both a modern React application and an older static TailAdmin-style page layer. That distinction is important when archiving files.

---

## 1. The project at a glance

```text
ntax/
├── frontend/              Browser application, static pages, and serverless endpoints
│   ├── src/               Active React + TypeScript source
│   ├── public/            Files served directly by Vite/Vercel
│   ├── api/               Small Vercel serverless endpoints
│   ├── pages/             Older static page export/reference material
│   └── scripts/           Build and one-off maintenance scripts
├── backend/               Django REST API and tax-domain engines
│   ├── core/              Database models, serializers, API views, routes, tests, jobs
│   ├── ntog/              Nigerian Tax Obligation Graph and classification rules
│   ├── osv/               Obligation State Vector calculations and forecasting
│   ├── cwna/              Consequence-Weighted Notification Algorithm
│   ├── reliefs/           Tax-relief eligibility logic
│   ├── banking/           Python Mono banking adapter
│   ├── config/            Django project configuration
│   └── api/               Vercel WSGI entry point
├── supabase_schema.sql    Supabase tables, row-level security, and triggers
└── Israel_Methodology_v7.pptx
                         Methodology/reference material, not application runtime code
```

### The main runtime paths

There are two related deployment paths:

```text
Browser
  └── frontend/src/main.tsx
       └── frontend/src/App.tsx
            ├── Supabase authentication/profile flow
            ├── dashboard.html inside frontend/public
            └── React AI workspace at /ai

Browser or serverless request
  ├── frontend/api/chat.ts       → Google Gemini
  └── frontend/api/mono-sync.ts  → Mono API

Browser API request
  └── backend/api/index.py
       └── Django config.urls
            └── backend/core/urls.py
                 └── backend/core/views.py
                      ├── models and serializers
                      ├── ntog classifier/rule graph
                      ├── osv calculations
                      ├── relief finder
                      └── notification tasks
```

The static pages in `frontend/public` are not the same thing as the React pages in `frontend/src/pages`. `Dashboard.tsx`, for example, deliberately displays `public/dashboard.html` inside an iframe. This is why the static files remain important even though React is the application shell.

---

## 2. Languages and why each one is used

### TypeScript and TSX

The frontend uses TypeScript (`.ts`) and TSX (`.tsx`). TypeScript is JavaScript with static type checking. TSX allows React components to write HTML-like markup inside TypeScript.

Example:

```tsx
export default function Dashboard() {
  return <div className="w-screen h-screen">Dashboard</div>;
}
```

TypeScript is useful here because transactions, profiles, API responses, and UI state have many fields. Interfaces such as `ParsedTransaction` make it harder to accidentally pass the wrong data shape between the parser, classifier UI, and persistence code.

### JavaScript

JavaScript files in `frontend/public/assets` are browser scripts loaded by static HTML pages. They work without going through React's component system. They typically read the page DOM, access browser storage, call APIs, or update dashboards.

JavaScript is also used by small Vercel handlers and one-off scripts where full TypeScript typing was not necessary.

### Python

The backend uses Python with Django and Django REST Framework. Python is a good fit for the tax engine because the rules are readable, data-oriented, and easy to test. Django supplies:

- URL routing;
- authentication integration;
- database models and migrations;
- request/response handling;
- test infrastructure;
- management commands.

### SQL

`supabase_schema.sql` defines the Supabase database used by the browser-side data layer. SQL is used because tables, relationships, indexes, triggers, and row-level security are database concerns rather than frontend or backend-language concerns.

### JSON and configuration files

`package.json`, `vercel.json`, `tsconfig*.json`, `tailwind.config.js`, and `.env.example` are configuration rather than business logic. They tell tools how to install, type-check, build, deploy, and run the application.

### HTML and CSS

HTML files in `frontend/public` are complete static pages. CSS files provide the visual layout for those pages. They are useful for the current presentation surface, but many were generated from or adapted from a TailAdmin-style template rather than written as React components.

---

## 3. Root-level files and folders

### `frontend/`

This is the browser-facing application. It contains the active React source, static HTML pages, browser assets, serverless API adapters, and frontend build configuration.

### `backend/`

This is the Django service. It owns the database-backed API, classification results, tax engines, scheduled work, and webhook endpoints.

### `supabase_schema.sql`

This is the SQL schema for the Supabase side of the project. It creates tables such as `profiles`, `transactions`, `documents`, `tasks`, `ai_chats`, `integrations`, `refund_claims`, `osv_snapshots`, and `feed_items`.

It also enables row-level security and adds policies such as “users can manage their own transactions.” The database trigger `handle_new_user()` creates a profile after a Supabase user is created.

The schema is not a random SQL dump. It is part of the data contract used by `frontend/src/utils/supabase.ts` and the browser-side dashboard scripts.

### `Israel_Methodology_v7.pptx`

This is reference material that influenced the product architecture. It is not imported by the application at runtime. It can be kept separately from the presentation codebase if the supervisor only needs the software.

---

## 4. Frontend directory

```text
frontend/
├── src/                 Active React application
├── public/              Directly served HTML, JavaScript, CSS, and images
├── api/                 Vercel serverless functions
├── pages/               Older static page export/reference directory
├── scripts/             Maintenance and generation scripts
├── index.html           HTML entry document containing the React root
├── package.json         Commands and npm dependencies
├── package-lock.json    Exact dependency resolution
├── vite.config.ts       Vite build and multi-entry configuration
├── vercel.json          Frontend deployment and route rewrites
├── tsconfig*.json       TypeScript compiler configuration
├── tailwind.config.js   Tailwind design-system configuration
├── postcss.config.js    CSS processing configuration
└── eslint.config.js     Linting rules
```

### `frontend/index.html`

This is the browser entry document. It contains the `<div id="root">` element that React mounts into. `src/main.tsx` finds this element and renders the application.

The important relationship is:

```text
index.html → src/main.tsx → src/App.tsx
```

### `frontend/package.json`

The `scripts` section defines the normal developer commands:

```json
"dev": "vite",
"build": "tsc -b && vite build --configLoader native",
"lint": "eslint .",
"preview": "vite preview"
```

The build command first runs TypeScript's project build and then Vite. The dependencies explain the application design:

- `react`, `react-dom`, and `react-router-dom`: UI and navigation;
- `axios`: HTTP requests and token interceptors;
- `@supabase/supabase-js`: Supabase authentication/data access;
- `@mono.co/connect.js`: bank connection interface;
- `pdfjs-dist` and `xlsx`: statement parsing;
- `recharts`: chart components;
- `framer-motion`, `motion`, and `gsap`: animation;
- `tailwindcss`, `clsx`, and `tailwind-merge`: styling;
- `vite`, TypeScript, and ESLint packages: development/build tooling.

### `frontend/package-lock.json`

This records the exact dependency tree installed by npm. It should be kept with `package.json`; deleting it makes installs less reproducible.

### `frontend/vite.config.ts`

This configures the frontend build.

Important parts:

- `react()` enables React support in Vite;
- port `3000` is the local development port;
- `rollupOptions.input` creates both the normal app entry and `src/ai-entry.tsx` as build entries;
- `output.entryFileNames` gives predictable asset names;
- the `@` alias points to `src`;
- the `@mono.co/connect` alias points to `src/mocks/mono-connect.ts`.

The last alias is important: code can import Mono's connector name while local development uses the mock implementation. That makes the UI testable without requiring the real Mono SDK in every environment.

### `frontend/vercel.json`

This controls frontend deployment. It runs `npm run build`, serves `dist`, defines cache headers, rewrites `/documents` to `documents.html`, maps the auth callback route, and falls back to `index.html` for client-side routes.

The fallback rewrite matters because React Router handles paths such as `/ai` in the browser. Without the rewrite, Vercel might look for a physical `/ai` file and return 404.

### TypeScript configuration files

- `tsconfig.json` is the project reference/root configuration.
- `tsconfig.app.json` controls application code under `src`.
- `tsconfig.node.json` controls Node-side configuration files such as `vite.config.ts`.

### `frontend/.env` and `.env.local`

These contain environment-specific values and must not be included in a supervisor-facing copy or committed to source control. Use `.env.example` if one is provided, or create a redacted example containing variable names only.

---

## 5. The active React source: `frontend/src`

### `src/main.tsx`

This is the React bootstrap file.

```tsx
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

`createRoot` attaches React to the HTML root. `StrictMode` enables extra development checks. The `!` after `getElementById('root')` tells TypeScript that the element is expected to exist in `index.html`.

### `src/App.tsx`

This is the top-level route and access-control decision point.

`AppContent` reads `isAuthenticated`, `isOnboarded`, and `isLoading` from `AuthContext`:

1. while loading, show a spinner;
2. if the user is not authenticated, render the auth/landing experience;
3. if authenticated but not onboarded, render onboarding terms/forms;
4. if authenticated and onboarded, render the dashboard or AI assistant.

The route `/auth/callback` is handled separately because OAuth providers redirect there after login. The wildcard route lets the application decide what to show for the remaining paths.

This file connects routing, authentication, onboarding, and the main product surfaces. It should be read before reading individual pages.

### `src/context/AuthContext.tsx`

This is the shared authentication and profile state layer.

Important responsibilities:

- defines the `UserProfile` shape used by the UI;
- maps Supabase/backend profile fields into frontend-friendly names;
- restores a saved session;
- logs in, registers, verifies OTP email codes, and logs out;
- supports Google login;
- stores demo/custom users for presentation mode;
- updates onboarding data;
- connects and disconnects a bank;
- exposes `useAuth()` to any component.

The `AuthProvider` wraps the application in `App.tsx`, so pages can call `useAuth()` without manually passing user data through every component.

The important design idea is shared state. `Dashboard.tsx`, `TailAdminAiWorkspace.tsx`, `Auth.tsx`, and other components all read the same authenticated profile instead of maintaining separate login state.

### `src/utils/api.ts`

This is the Axios client for the Django API.

The `baseURL` uses `VITE_API_URL` when deployed and falls back to `http://localhost:8000/api` locally. The request interceptor adds:

```ts
Authorization: `Bearer ${accessTokenMemory}`
```

The response interceptor catches a `401`, sends the refresh token to `/api/auth/refresh/`, stores the new access token, and retries the original request. This keeps individual pages from duplicating token-refresh code.

### `src/utils/supabase.ts`

This creates the Supabase client from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. It is used for browser-side authentication and Supabase data operations.

Do not confuse the Supabase anonymous key with a secret server key. The browser key is designed to be public, but the database must still enforce row-level security.

### `src/pages/Auth.tsx`

This is the large authentication and onboarding UI. It contains:

- welcome, login, registration, and verification views;
- taxpayer type choices;
- Nigerian state and business profile choices;
- turnover, assets, employment, rent, pension, and VAT questions;
- file/statement import entry points;
- the visual illustrations used in the auth flow.

It calls functions exposed by `AuthContext` rather than directly owning the session. That separation lets the UI collect form data while the context decides how data is persisted.

### `src/pages/AuthCallback.tsx`

This page completes OAuth login. It supports both:

- a PKCE `code` returned in the query string;
- legacy implicit-flow `access_token` and `refresh_token` values in the URL hash.

It exchanges/restores the session through Supabase, hydrates the user profile through `AuthContext`, clears sensitive URL values with `history.replaceState`, then navigates to the correct destination.

### `src/pages/Dashboard.tsx`

This page is a React wrapper around the static dashboard:

```tsx
<iframe src={dashboardUrl} ... />
```

It passes the authenticated name and email as query parameters. The actual dashboard markup and browser scripts live in `frontend/public/dashboard.html` and `frontend/public/assets`.

This is one of the most important relationships in the codebase because removing the static dashboard files would break the React dashboard screen.

### `src/pages/AiAssistant.tsx`

This is a thin adapter that renders `TailAdminAiWorkspace`. It exists so routing can refer to a product-level page name while the workspace implementation remains in its own file.

### `src/pages/TailAdminAiWorkspace.tsx`

This is the AI workspace shell. It renders the assistant layout, sidebar/menu, user identity, sign-out action, and `NtaxChatApp`.

### `src/components/agents/`

These components form the AI assistant UI:

- `NtaxChatApp.tsx`: main conversation state, message sending, session display, and response rendering;
- `chat-app.tsx`: reusable chat UI behavior;
- `StreamingResponse.tsx`: displays response text as it arrives or is processed;
- `AgentActivity.tsx`: shows agent/tool activity;
- `ApprovalCard.tsx`: presents decisions that require user confirmation;
- `Citations.tsx`: renders source links/citations;
- `TodoList.tsx`: renders a structured filing/compliance plan;
- `AiSidebar.tsx`: session/navigation sidebar;
- `agent-disclosure.tsx`: explains that an AI system is responding;
- `types.ts`: shared TypeScript types for messages, citations, plans, and approvals.

The backend AI endpoint returns structured JSON with `response`, `sessionTitle`, `sources`, `filingPlan`, and `approval`. These components turn those fields into UI widgets.

### `src/pages/LandingPage.tsx` and `src/pages/LuminaLanding.tsx`

These are landing-page presentations. They contain marketing/entry UI and may be used by authentication views or future route changes. They are separate from the authenticated dashboard.

### `src/pages/Analytics.tsx`, `Obligations.tsx`, `Reliefs.tsx`, `Settings.tsx`

These are product page components for analytics, tax obligations, relief recommendations, and settings. Some product surfaces still rely on static HTML pages or backend endpoints, so a page component may be a future/alternate surface rather than the only implementation.

### `src/pages/Onboarding.tsx`

This is the onboarding-specific component used when the authenticated profile has not completed setup. It collects or displays taxpayer context needed by the tax engines.

### `src/components/motion/`

These are reusable animated controls: buttons, inputs, checkboxes, radios, popovers, sidebars, and action transitions. They are presentation components; they should not contain authentication, database, or tax-classification rules.

### `src/components/Footer.tsx`, `LiquidGlassFooter.tsx`, `MagicButton.tsx`

These are reusable visual components used by landing/auth/product surfaces.

### `src/lib/`

- `ease.ts` stores shared animation curves and spring configurations.
- `utils.ts` exposes `cn()`, a small helper for safely combining Tailwind class names.
- `hooks/use-touch-capable.ts` detects touch-capable devices so components can adjust interaction behavior.

### `src/assets/`

These are assets imported by React and processed by Vite. Imported assets are different from files in `public`: Vite fingerprints and bundles imported assets, while public files are copied/served at known paths.

### `src/mocks/mono-connect.ts`

This is a local mock for the Mono Connect SDK. The alias in `vite.config.ts` makes imports resolve to this file. It allows demos and local UI work without opening a real bank connection.

### `src/ai-entry.tsx`

This is a second React entry point used to mount the chat experience into a static page when an element named `ntax-react-chat-root` exists. It is why Vite has two build inputs.

### `src/utils/statementParser.ts`

This is one of the most important frontend files. It converts bank files into a common `ParsedTransaction` format.

It supports:

- Excel and CSV through `xlsx`;
- text-based PDFs through `pdfjs-dist`;
- scanned PDFs through dynamically loaded Tesseract OCR;
- different Nigerian bank date, currency, heading, and narration formats.

Important functions:

- `normalizeDate()` converts Excel serial dates and common date strings to `YYYY-MM-DD`;
- `cleanCurrency()` converts values such as `₦1,500.00`, `(25,000)`, and `-10,000` to numbers;
- `extractCounterparty()` extracts a likely sender/recipient from narration;
- `parseSpreadsheetStatement()` discovers sheets and columns before producing transactions;
- `parsePdfStatement()` extracts text/positions and groups rows into transactions;
- `persistParsedTransactionsToDB()` stores parsed data in the browser-side transaction layer.

The stable ID function uses a deterministic hash of file name, row/page, date, narration, and amount. That helps prevent duplicate imports.

The regexes in this file are format-detection rules, not tax decisions. Tax classification belongs to the classification layer, especially `backend/ntog/classifier.py` and the browser transaction database logic.

### `src/utils/monoSandboxService.ts`

This adapts bank-feed results into `ParsedTransaction` objects. It can:

- call the frontend serverless Mono endpoint;
- provide fallback demo transactions for presentations;
- calculate inflow/outflow totals;
- persist normalized transactions.

It is a bridge between the bank-connect UI and the transaction persistence/classification flow.

---

## 6. Frontend public files

`frontend/public` is served directly. Vite does not import these files like React modules; they are available by URL.

### Static HTML pages

Files such as `dashboard.html`, `transactions.html`, `tax-activity.html`, `tax-clarity.html`, `documents.html`, `refunds.html`, `chat.html`, and `profile.html` are static page surfaces. They usually load shared scripts from `public/assets`.

The many TailAdmin demonstration files (`buttons.html`, `cards.html`, `charts`, `forms`, `modals.html`, `tabs.html`, and similar names) are template/demo pages. They are not automatically part of the React application. Keep them only if they are linked by the presentation or intentionally retained as design references.

### `public/assets/`

The important runtime assets include:

- `ntax-db.js`: browser-side data access, transaction storage, classification helpers, and dashboard data operations;
- `ntax-pages-controller.js`: shared behavior for static pages and navigation;
- `statement-import.js`: static-page statement import behavior;
- `ntax-mono-integration.js` and `mono-connect.js`: bank connection integration;
- `ntax-live-metrics.js` and `tax-live-metrics.js`: dashboard metric refresh behavior;
- `ntax-notification-engine.js`: browser notification/feed behavior;
- `sync-tailadmin-header.js`: keeps shared static-page header/navigation behavior aligned;
- `pwa.js` and `sw.js`: progressive web app/service worker support;
- logos, charts, icons, map assets, and illustrations: presentation resources.

Some files appear duplicated, for example `tax-live-metrics.js` and `ntax-live-metrics.js`, or image copies under multiple folders. Do not archive duplicates solely by filename. First search the HTML and scripts for references because static pages often refer to assets by string path.

### `public/auth/`

These are static auth callback pages. They are related to the rewrite rules in `frontend/vercel.json` and provide a direct callback surface for deployed authentication flows.

### `public/manifest.webmanifest`, `public/sw.js`, and `public/pwa.js`

These implement installable/PWA behavior. They are runtime files if the deployed app is expected to work as an installable web app.

### `public/images/` and `public/src/images/`

These contain avatars and template image resources. They are static assets, not code. The duplicate-looking folders should be reviewed by reference before cleanup.

---

## 7. Frontend API functions

### `frontend/api/chat.ts`

This is a Vercel serverless endpoint for the AI assistant.

The handler:

1. allows the required HTTP methods and handles CORS;
2. accepts `message`, `prompt`, and conversation `history`;
3. reads the Gemini key from server environment variables;
4. builds a system instruction telling Gemini to return one JSON object;
5. normalizes consecutive user/model turns;
6. calls one of the configured Gemini model names;
7. parses the structured result;
8. returns the response, title, citations, filing plan, approval, model, and provider.

The structured response is what connects backend AI output to `Citations`, `TodoList`, and `ApprovalCard` in the React assistant.

The API key is read from `process.env`, not sent from the browser. This is why this endpoint must run server-side.

### `frontend/api/mono-sync.ts`

This is the server-side Mono adapter. It keeps `MONO_SECRET_KEY` away from the browser.

The main steps are:

1. validate the request origin and method;
2. validate the authorization code;
3. exchange the code for a Mono account ID;
4. retrieve account details;
5. retrieve transactions, retrying briefly while Mono is still processing data;
6. convert kobo to naira exactly once;
7. return normalized transactions and account metadata.

`frontend/src/utils/monoSandboxService.ts` consumes this endpoint.

---

## 8. Backend directory

```text
backend/
├── config/                  Django project configuration
├── core/                    Main application and REST API
│   ├── models.py            Database entities
│   ├── serializers.py       JSON validation/conversion
│   ├── views.py             API request handlers
│   ├── urls.py              Endpoint paths
│   ├── tasks.py             Celery background jobs
│   ├── tests.py             Regression and domain tests
│   ├── migrations/          Database schema history
│   └── management/commands/ Operational CLI commands
├── ntog/                    Nigerian Tax Obligation Graph
├── osv/                     Obligation State Vector calculations
├── cwna/                    Consequence-Weighted Notification Algorithm
├── reliefs/                 Relief eligibility and savings
├── banking/                 Python Mono integration adapter
├── api/index.py             Vercel WSGI entry point
├── manage.py                Django CLI entry point
├── requirements.txt         Python dependencies
├── Procfile                 Web/Celery process definitions
└── vercel.json              Backend deployment and cron configuration
```

### `backend/manage.py`

This is Django's command-line entry point. The important line sets:

```python
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
```

That tells Django which settings module to load before commands such as `runserver`, `migrate`, and `test` execute.

### `backend/config/settings.py`

This is the backend's central configuration file. It loads environment variables, configures installed apps and middleware, chooses PostgreSQL when `DATABASE_URL`/`SUPABASE_DB_URL` exists, and otherwise uses local SQLite.

Important areas:

- `INSTALLED_APPS` registers `core`, `ntog`, `osv`, `cwna`, `reliefs`, and `banking`;
- `MIDDLEWARE` handles CORS, security, sessions, CSRF, auth, and messages;
- `REST_FRAMEWORK` applies JWT authentication, authenticated-by-default permissions, and request throttling;
- `SIMPLE_JWT` controls access/refresh token lifetimes and rotation;
- CORS/CSRF settings restrict browser origins;
- production settings enable HTTPS, secure cookies, HSTS, and related headers when `DEBUG` is false.

This file explains why `.env` files are sensitive: database URLs, secret keys, webhook secrets, Redis URLs, and provider credentials are read here.

### `backend/config/urls.py`

The project-level router mounts `core.urls` under `/api/`. The optional admin route is inserted only when `ENABLE_DJANGO_ADMIN` is enabled.

### `backend/config/asgi.py` and `backend/config/wsgi.py`

These expose the Django application to ASGI and WSGI servers. WSGI is used by the Vercel entry point; ASGI is available for servers that support asynchronous Python interfaces.

### `backend/config/celery.py`

This configures Celery, the background-job system. Celery workers handle work that should not block a web request, such as periodic banking synchronization, OSV recalculation, and push reminders.

### `backend/api/index.py`

This is the Vercel Python entry point. It adds the backend directory to `sys.path`, sets `DJANGO_SETTINGS_MODULE`, and creates the WSGI application. Vercel uses it because `backend/vercel.json` points all backend routes to `api/index.py`.

### `backend/requirements.txt`

This lists Python packages. The important groups are:

- Django/DRF: web API and serialization;
- SimpleJWT and CORS headers: authentication and browser access;
- PostgreSQL/SQLite support: database access;
- NumPy: vector calculations in OSV;
- Celery/Redis: background jobs;
- requests: external Mono calls;
- pywebpush: browser push notifications;
- gunicorn: production WSGI process.

### `backend/Procfile`

This documents process types:

```text
web:    gunicorn config.wsgi:application
worker: celery -A config worker
beat:   celery -A config beat
```

The web process serves requests. The worker executes queued jobs. The beat process schedules recurring jobs.

### `backend/vercel.json`

This deploys the Python API with `@vercel/python`, routes requests to the WSGI function, and schedules the daily reminder endpoint.

---

## 9. Backend data model: `backend/core`

### `core/models.py`

This defines Django database tables as Python classes.

Important entities:

- `TaxpayerProfile`: taxpayer type, sector, turnover, assets, VAT status, rent, pension, state, TIN, and Mono account information;
- `OSVSnapshot`: stored VAT, CIT, PAYE, stamp-duty, deadline, and compliance-risk values;
- `Transaction`: amount, date, description, counterparty, source, and classification state;
- `FeedItem`: taxpayer-facing warning/information/deadline messages;
- `ReliefRecord`: a relief recommendation and its estimated saving;
- `TaxRuleSource`: traceable legal source metadata;
- `ClassificationResult`: an audit record of each classifier decision;
- `WhatsAppWebhookEvent`: idempotent webhook event storage;
- `PushSubscription`: browser push subscription information.

The foreign keys to `TaxpayerProfile` enforce ownership. `on_delete=models.CASCADE` means deleting a profile removes dependent records. In a production system, deletion/retention policy should be reviewed carefully because financial data may need controlled retention.

The classification fields on `Transaction` are deliberately separate from the audit rows in `ClassificationResult`. The transaction stores the current decision; the result table stores the evidence and history behind decisions.

### `core/migrations/`

Migrations are versioned database changes. They should be kept, even if the database already exists, because a new developer or deployment uses them to recreate the schema.

- `0001_initial.py`: initial application tables;
- `0002...`: tax rule sources and transaction classification fields;
- `0003_whatsappwebhookevent.py`: WhatsApp webhook event storage;
- `0004_pushsubscription.py`: push subscription storage;
- `0005_state_selection.py`: state-selection/profile update.

Never archive a migration just because it is old. Django needs the complete migration chain.

### `core/serializers.py`

Serializers convert Django models to JSON and validate incoming JSON. They are the boundary between Python objects and HTTP payloads.

Examples:

- `RegisterSerializer` validates email/password and creates users;
- `TaxpayerProfileSerializer` shapes profile data;
- `TransactionSerializer` validates positive amounts and descriptions and includes the latest classification;
- `ClassificationResultSerializer` exposes rule evidence;
- `TaxRuleSourceSerializer`, `FeedItemSerializer`, and `ReliefRecordSerializer` expose domain records.

### `core/urls.py`

This file maps URL paths to view classes. The major groups are:

- `/auth/`: registration, login, refresh;
- `/profile/`: profile read/update;
- `/osv/`: obligation state vector;
- `/obligations/`, `/reliefs/`, `/feed/`: dashboard intelligence;
- `/transactions/`: list/create/review/classification/batch classification;
- `/rule-sources/` and `/rule-graph/`: legal/rule provenance;
- `/banking/`: link, unlink, and sync;
- `/webhooks/`: Mono and WhatsApp callbacks;
- `/push/` and `/jobs/`: notifications and scheduled work.

### `core/views.py`

This is the largest backend file because it coordinates HTTP requests with the domain modules.

Important view groups:

- auth/profile views create or hydrate user data;
- `TransactionView` accepts manual/imported transactions and persists classifications;
- `TransactionClassificationView` returns or updates classification evidence;
- `NeedsReviewView` returns ambiguous transactions;
- `RuleGraphView` exposes graph information for explanations/debugging;
- `OSVView` calculates and returns current liabilities/risk;
- `ReliefView` and `ObligationsView` expose tax guidance;
- banking views coordinate Mono account linking and synchronization;
- webhook views verify external callbacks;
- `BatchClassifyView` applies classification to multiple records.

The helper `classify_and_persist()` is a key connection point. It calls the classifier, copies the decision onto the transaction, and writes an audit `ClassificationResult`.

### `core/tasks.py`

Celery jobs are background equivalents of API actions:

- process a transaction event;
- perform daily Mono synchronization;
- recompute weekly OSV values;
- send due reminders.

These functions import the same domain engines used by views. That keeps scheduled work consistent with interactive work.

### `core/tests.py`

The tests protect the business rules, not just HTTP status codes. They cover:

- taxable, transfer, payroll, purchase, export, owner-draw, and bank-fee classification;
- rule graph node/edge traversal and legal reference resolution;
- stamp duty thresholds;
- forecast behavior with insufficient data;
- WhatsApp webhook signatures and idempotency;
- admin/security defaults;
- registration and transaction validation.

These tests are especially important before archiving code because they show which behavior the project considers contractual.

### `core/management/commands/staging_check.py`

This is an operational Django command for checking staging readiness. It belongs to development/deployment tooling, not to the request path, but it can be useful during handoff.

### `core/admin.py`, `core/apps.py`, and `__init__.py`

- `apps.py` registers the Django app metadata;
- `admin.py` is the place for Django admin registrations;
- `__init__.py` marks Python packages and may intentionally be empty.

---

## 10. The tax-domain engines

### `backend/ntog/`: Nigerian Tax Obligation Graph

The NTOG package represents tax rules as a graph rather than a single long conditional statement.

#### `ntog/engine.py`

Defines `NTOGNode`, `NTOGEdge`, and `NTOG`.

- nodes represent decisions, thresholds, obligations, penalties, state transitions, or reliefs;
- edges describe relationships such as triggers, requires, computes, or exempts;
- `get_nodes_by_type()` and `get_edges_by_type()` let other modules inspect graph sections;
- `get_active_edges()` filters time-sensitive relationships;
- `traverse_all_components()` validates that graph components are reachable.

#### `ntog/builder.py`

Builds the NTA 2025 rule graph. It creates nodes and edges with legal references and exposes a cached `get_ntog()` accessor so the graph is not rebuilt unnecessarily on every call.

#### `ntog/constants.py`

Stores tax rates, thresholds, filing days, and algorithm constants such as CIT/PAYE bands, VAT rates, stamp-duty values, and relief caps. Constants keep values in one place so engines do not repeat magic numbers.

#### `ntog/law_sources.py`

Registers legal-source metadata used by the graph. A rule can point to an instrument, section, source file, or page so explanations can show provenance.

#### `ntog/queries.py`

Contains small query helpers such as active-obligation lookup. It is intentionally separate from the graph builder so database/query logic does not get mixed with graph construction.

#### `ntog/classifier.py`

This is the deterministic transaction classifier.

Its general order is:

1. combine relevant transaction text;
2. normalize case, whitespace, separators, and aliases;
3. inspect structural fields such as type, source, amount, and direction;
4. inspect keyword/pattern evidence such as airtime, data, wallet, salary, or transfer signals;
5. attach candidate tax treatments and rule IDs;
6. calculate a confidence score;
7. return a `ClassificationDecision` with label, reasons, citations, and engine version.

The important safety principle is conservative classification. A bank narration alone should not automatically prove a legal exemption. Low-confidence or ambiguous results go to `Needs review`.

### `backend/osv/`: Obligation State Vector

`osv/engine.py` calculates a compact state for a taxpayer:

- VAT liability;
- CIT liability;
- PAYE liability;
- accumulated stamp duty;
- deadline proximity;
- a normalized compliance-risk score.

`compute_osv()` collects those components into an array, compares it with a compliance-threshold vector using NumPy, and returns a dictionary suitable for the dashboard/API.

`osv/forecast.py` contains explainable linear forecasting. It refuses to forecast with too little history, returns a confidence label, and includes a chronological backtest with MAE/MAPE.

### `backend/cwna/`: notification prioritization

`cwna/engine.py` turns active obligations into taxpayer feed items. It estimates deadlines and penalties, applies the notification score formula, converts the score into informational/warning/critical urgency, writes a message, and sorts the highest-risk notices first.

The functions `get_nearest_deadline()` and `project_penalty()` currently contain prototype/dummy behavior. They should be treated as replaceable calculation points before production filing automation.

### `backend/reliefs/finder.py`

This traverses relief nodes from the NTOG and checks eligibility against the taxpayer profile. It currently contains explicit checks for rent, pension, small-company status, new hires, and agriculture. It returns estimated savings, required documentation, claim instructions, and an eligibility note.

### `backend/banking/mono.py`

This is the Python Mono adapter. It exchanges a connection code, retrieves account details, fetches transactions with pagination, converts kobo to naira, and maps Mono narration/direction into the internal transaction type.

There is also a frontend/serverless Mono adapter in `frontend/api/mono-sync.ts`. The two adapters serve different deployment paths; both must normalize data to the same conceptual transaction shape.

---

## 11. End-to-end workflows

### Login and onboarding

```text
Auth.tsx
  → AuthContext.login/register
    → Supabase auth or Django auth API
      → profile is loaded/mapped
        → App.tsx checks isAuthenticated/isOnboarded
          → onboarding or Dashboard
```

### OAuth callback

```text
Supabase/Google
  → /auth/callback
    → AuthCallback.tsx
      → exchange code or restore tokens
        → hydrateAuthenticatedUser()
          → remove tokens from URL
            → routeAfterAuthentication()
```

### Statement import

```text
Auth or dashboard import control
  → statementParser.ts
    → detect file type
      → parse spreadsheet/PDF/OCR
        → normalize dates, currency, narration, counterparty
          → stable transaction IDs
            → persistParsedTransactionsToDB()
              → browser dashboard/classification UI
```

### Bank connection

```text
Mono Connect UI
  → authorization code
    → frontend/api/mono-sync.ts or backend banking view
      → Mono account auth/details/transactions
        → kobo → naira normalization
          → ParsedTransaction / Transaction
            → classification and dashboard updates
```

### Transaction classification

```text
TransactionView or batch endpoint
  → normalize transaction
    → ntog.classifier.classify_transaction()
      → structural + narration + graph evidence
        → ClassificationDecision
          ├── current Transaction classification fields
          └── ClassificationResult audit record
```

### AI assistant

```text
NtaxChatApp
  → /api/chat
    → frontend/api/chat.ts
      → Gemini system instruction + conversation history
        → structured JSON response
          → chat text, citations, filing plan, approval card
```

### Dashboard intelligence

```text
API view or browser data layer
  → profile + transactions
    → OSV engine
      → obligations + deadlines + risk
        → CWNA notifications
          → feed/dashboard/push reminder
```

---

## 12. Packages, generated folders, and archive candidates

The following are not application source:

### Dependency packages

- `frontend/node_modules`: installed npm packages;
- `backend/venv`: installed Python packages.

They can be recreated from `package-lock.json` and `requirements.txt`. They should not be presented as project code.

### Generated output

- `frontend/dist`: Vite production build output.

It can be recreated with `npm run build`. Keep it only if the supervisor specifically needs to inspect the built artifact.

### Caches and logs

- `frontend/.npm-cache-codex`;
- `.npm-cache-deploy*`;
- deployment debug logs;
- Python `__pycache__` folders.

These are safe to archive or omit from a presentation copy.

### Older static/reference material

- `frontend/pages/analytics`: an older static page export/reference tree;
- `frontend/scraped_tailadmin`: scraped/template source used by earlier page generation;
- `frontend/public` TailAdmin demo pages that are not linked by current product routes;
- one-off scripts under `frontend/scripts`;
- `frontend/temp_check.js`;
- root-level `.agent`, `design-system`, and `page_1790355550244` folders, if still present.

Do not classify all static pages or scripts as dead by filename alone. Search references first. The active `Dashboard.tsx` depends on `public/dashboard.html`, and `vercel.json` explicitly rewrites several static routes.

### Files that should not be archived casually

- `frontend/src`;
- `frontend/public/assets/ntax-*.js` and other scripts referenced by static HTML;
- `frontend/public/dashboard.html`, `transactions.html`, `documents.html`, `refunds.html`, and auth callbacks if those routes are presented;
- `frontend/package.json` and `package-lock.json`;
- frontend and backend deployment config;
- `backend/core/migrations`;
- `backend/core/models.py`, `serializers.py`, `views.py`, `urls.py`, and tests;
- all tax engine packages;
- `.env.example` or a redacted environment template.

---

## 13. How to safely archive for a supervisor presentation

Use a reversible move outside the working project, for example:

```text
C:\Users\HomePC\Desktop\Projects\ntax-archive
```

Recommended process:

1. Stop dev servers and background workers.
2. Make a copy or commit/snapshot before moving anything.
3. Keep secrets out of the presentation copy.
4. Move obvious caches, dependency folders, Python bytecode, and generated output first.
5. Move one-off generator scripts and old static exports only after reference checks.
6. Run the frontend build and backend tests.
7. Open the main dashboard, authentication flow, statement import, transaction review, and AI assistant.
8. If a route breaks, restore the last archived item and search for its references.

Useful validation commands from the project folders are:

```powershell
# frontend
npm run build
npm run lint

# backend
backend\venv\Scripts\python.exe backend\manage.py test core --verbosity 1
```

The build proves that the React/TypeScript application compiles. The Django tests prove that core classification, graph, security, webhook, and forecast behaviors still pass. Neither command alone proves every static HTML page works, so the presentation routes should also be checked manually.

---

## 14. Important architectural observations

### There are two data layers

The codebase contains a Supabase schema/browser data layer and a Django/PostgreSQL/SQLite API layer. They model similar concepts—profiles, transactions, OSV values, feed items, and classifications—but they are not identical schemas.

When adding a feature, first decide which system is the source of truth for that feature. Then update the corresponding frontend type, API serializer/model, database schema/migration, and tests.

### There are two Mono adapters

`frontend/api/mono-sync.ts` is a TypeScript serverless handler. `backend/banking/mono.py` is a Python adapter. Both convert Mono data, but they live in different request paths. A future cleanup should decide whether one should become the canonical integration path.

### The dashboard is partly static

React controls authentication and the top-level screen. The dashboard itself is an iframe around a static HTML page. That explains why a change to React may not change dashboard widgets, and why deleting static assets can break an apparently unrelated React component.

### Tax decisions are intentionally auditable

The classifier returns reasons, rule IDs, confidence, feature snapshots, and engine versions. `ClassificationResult` makes the decision explainable and reviewable. This is more important than simply returning a category because tax classifications can affect filing decisions.

### Some tax engines are prototype boundaries

The architecture is strong enough to show the intended separation—classification, graph rules, OSV, notifications, and reliefs—but some calculations are deliberately baseline/prototype logic. In particular, deadline and penalty helpers in CWNA should be reviewed by a tax professional before production automation.

---

## 15. A good reading order for a new developer

1. Read this guide's runtime paths.
2. Read `frontend/src/main.tsx` and `frontend/src/App.tsx`.
3. Read `frontend/src/context/AuthContext.tsx` at a high level.
4. Read `frontend/src/pages/Dashboard.tsx` and `frontend/public/dashboard.html` together.
5. Read `frontend/src/utils/statementParser.ts` for data normalization.
6. Read `frontend/api/chat.ts` and `frontend/api/mono-sync.ts` for serverless boundaries.
7. Read `backend/config/settings.py`, `config/urls.py`, and `core/urls.py`.
8. Read `backend/core/models.py`, `serializers.py`, and the relevant sections of `views.py`.
9. Read `backend/ntog/engine.py`, `builder.py`, `classifier.py`, and `constants.py`.
10. Read `backend/osv/engine.py`, `cwna/engine.py`, and `reliefs/finder.py`.
11. Finish with `backend/core/tests.py` because the tests show the intended behavior more clearly than many comments.

This order follows the application from boot, to user state, to data ingestion, to API routing, to tax logic, and finally to verification.

