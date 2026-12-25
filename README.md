# CareSync Client

**CareSync — Next-Gen Telehealth & Specialist Care Booking Platform.**

This repository contains the CareSync web client: a responsive Next.js App Router application with the public homepage, specialist discovery, doctor profiles, About and Contact pages, authentication, editable profiles, the patient/operator/admin dashboards, Stripe payment return handling, and the patient AI health assistant. It talks to the companion Express API in `../server`.

## Repository Information

| Repository | URL |
| --- | --- |
| Client (this repository) | <https://github.com/Emransani01/CareSync-Client> |
| Server (companion API) | <https://github.com/Emransani01/CareSync-Server> |

> **Deployment reference:** The assignment brief lists `https://caresync-health.vercel.app` as the existing live URL. That URL is **not verified as serving this repository's current build** by this README. Treat it as **NEEDS VERIFICATION** until the live smoke-test checklist passes against the deployed build. Deployment and live credentials must be verified separately before submission.
>
> Homepage trust metrics and testimonials are clearly labelled demo/sample content, not live platform statistics. The footer links to the confirmed CareSync Facebook, LinkedIn, and GitHub profiles. The support page states that public phone/email support details are not published yet; support is handled through the signed-in ticket form.

---

## Main Features

- **Homepage:** responsive navbar/footer, live department and clinic-city hero search, four-step patient journey, live featured/top-rated verified specialists from the API, live departments, clearly labelled demo trust metrics/testimonials, and a CareSync AI preview.
- **Find Specialists:** `/doctors` search with department, city, minimum/maximum fee filters, sorting, URL-driven state, server-side pagination, and `/doctors/[id]` profile pages with booking links.
- **Booking and appointments:** slot selection, booking confirmation, patient appointment list/detail, cancellation for pending/confirmed appointments without an outstanding captured payment balance (a refund-required notice is shown while captured money remains unrefunded), and reschedule support where offered by the Server API.
- **Payments:** Pay-now handoff to Stripe Checkout from pending online appointments, plus `/payments/success`, `/payments/cancel`, and `/payments/fail` pages that verify status through the authenticated API, poll briefly for webhook confirmation, survive refresh, and never trust URL parameters alone.
- **Authentication:** email/password login, patient registration, doctor/operator registration, Google OAuth, in-memory access token, HttpOnly refresh-cookie session restoration, CSRF header handling, logout, role-based redirects, and protected routes.
- **Profile:** `/profile` editing for name, phone, bio, and avatar, including validated ImgBB image upload through the Server API.
- **CareSync AI:** `/ai-assistant` patient-only chat with private conversation history, confirmed permanent conversation deletion, privacy/retention disclosure, loading/error states, safety disclaimers, and grounded department/specialist suggestions from the Server API.
- **Patient dashboard:** care overview, appointments, appointment detail, payment history, transaction detail, and downloadable plain-text receipts.
- **Operator dashboard:** overview, availability rules, slot create/edit/remove, patient queue, attendance and appointment progress, clinical records/symptom logs, prescriptions, consultation notes, clinics, and earnings/rating analytics.
- **Admin dashboard:** platform analytics, doctor verification and private document inspection/download, approve/reject/suspend/reactivate actions, account management, clinics, departments, reviews, support tickets, audit logs, read-only appointment oversight, transaction/payment audit, and refund/reconciliation controls.
- **About and Contact:** vision, mission, illustrative advisory roles, live network clinics, clinical standards; authenticated support-ticket form, emergency guidance, and an illustrative OpenStreetMap embed.
- **Quality engineering:** strict TypeScript, ESLint, Vitest + jsdom + Testing Library, Zod response validation, custom loading/error/empty states, and accessible UI primitives.

Optional assignment features not implemented in this client: persistent dark/light theme toggle, PDF invoice download, and saved-specialists/wishlist UI.

---

## Technology Stack

- **Framework:** Next.js 16.5.2 (App Router, Turbopack)
- **UI:** React 19.3.1, Tailwind CSS 4, `@base-ui/react`, shadcn-style components, `lucide-react`, `motion`, `sonner`
- **Language:** TypeScript 5 (strict)
- **Validation:** Zod 4
- **Tests:** Vitest 5, jsdom, Testing Library
- **Runtime:** Node.js `>=24` (deployment target); npm

---

## Client / Server Architecture

```text
Browser
  |
  v
CareSync Client (Next.js App Router)
  |  public API base URL: NEXT_PUBLIC_API_BASE_URL
  |  local direct development: http://localhost:5000/api/v1
  |  Vercel production:        /api/v1 (same-origin proxy)
  |
  |  Next.js rewrite (next.config.ts):
  |  /api/:path*  ->  API_PROXY_TARGET/api/:path*
  v
CareSync Server (Express API)
  |  canonical API prefix: /api/v1
  |  compatibility aliases: /api/appointments, /api/slots, /api/admin/*,
  |                         /api/analytics/operator
  v
MongoDB + Stripe + Google OAuth + ImgBB + OpenAI-compatible AI provider
```

### Deployment authentication topology

The Vercel frontend and Render API use different registrable domains (`vercel.app` and `onrender.com`). A direct cross-site browser call would not send the Server's `SameSite=Strict` refresh cookie and the frontend could not read the API-host CSRF cookie. The client therefore proxies `/api/:path*` through the Vercel origin:

- The browser calls `NEXT_PUBLIC_API_BASE_URL=/api/v1` on the Vercel origin.
- `next.config.ts` rewrites `/api/:path*` to `${API_PROXY_TARGET}/api/:path*`, where `API_PROXY_TARGET` is a **server-side-only** environment variable containing the bare Render API origin.
- Refresh and CSRF cookies are first-party to the Vercel origin, so the existing HttpOnly / `SameSite=Strict` / double-submit CSRF design is preserved without weakening cookie settings.
- There are no client `src/app/api` route handlers, so the `/api/:path*` rewrite has no local route conflict.
- `API_PROXY_TARGET` is read when `next.config.ts` runs, so set it before building and trigger a new build/redeployment after changing it.
- Stripe webhooks must continue to call the Render API directly at `/api/v1/payments/stripe/webhook`; do not route the webhook through Vercel.
- Outside Vercel, if `API_PROXY_TARGET` is unset, no rewrite is registered. This keeps local direct-API development (`NEXT_PUBLIC_API_BASE_URL=http://localhost:5000/api/v1`) working unchanged. Vercel builds fail if either production proxy variable is missing or malformed.

### Vercel project settings

- **Root Directory:** `client`
- **Node.js version:** `24.x` (also declared as `node >=24` in `package.json`)
- **Install Command:** `npm ci`
- **Build Command:** `npm run build`
- **Output:** Next.js default; do not use static export.
- **Production and Preview environment:** `NEXT_PUBLIC_API_BASE_URL=/api/v1` and `API_PROXY_TARGET=https://<render-service-origin>` (bare HTTPS origin). The Next config validates these values during Vercel builds.
- `API_PROXY_TARGET` is server-side only; never prefix it with `NEXT_PUBLIC_`. It is read at build time, so changing the Render origin requires a new build/deployment.
- The repository intentionally has no `vercel.json`; use Vercel project settings and Next.js auto-detection. Keep `AUTH_COOKIE_DOMAIN` unset on Render.

---

## Requirements

- Node.js `>=24` and npm
- A running CareSync Server (`../server`) and its MongoDB/external-service configuration for full functionality
- Git (for cloning and version control)

---

## Local Installation and Setup

1. Install dependencies:

   ```powershell
   cd client
   npm install
   ```

2. Create `.env.local` from `.env.example`.

3. Choose one local API mode:

   **Direct API (no rewrite):**

   ```dotenv
   NEXT_PUBLIC_API_BASE_URL=http://localhost:5000/api/v1
   ```

   **Same-origin proxy (matches production):**

   ```dotenv
   NEXT_PUBLIC_API_BASE_URL=/api/v1
   API_PROXY_TARGET=http://localhost:5000
   ```

4. Start the Server from `../server` (see `../server/README.md`), then start the client:

   ```powershell
   npm run dev
   ```

5. Open `http://localhost:3000`.

---

## Environment Variables

Copy `.env.example` to `.env.local` for local development. Do not edit or commit real environment files.

| Variable | Production requirement | Scope | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | **Mandatory** for the Vercel same-origin proxy: set `/api/v1` | Browser-visible | API base URL. Use `/api/v1` for the same-origin Vercel proxy; use `http://localhost:5000/api/v1` for direct local development. Defaults to `http://localhost:5000/api/v1` when unset. Never put secrets in this variable. |
| `API_PROXY_TARGET` | **Mandatory** for the Vercel same-origin proxy: bare Render API origin; optional for local direct-API mode | Server-side only (`next.config.ts`) | Bare `http(s)` origin of the Render API service, for example `https://<your-render-service>.onrender.com`. Used only to build the Next.js `/api/:path*` rewrite. Not embedded in the browser bundle. Paths, query strings, fragments, credentials, and non-HTTP protocols are rejected. |

If `NEXT_PUBLIC_API_BASE_URL=/api/v1` is deployed without `API_PROXY_TARGET`, no rewrite is registered and API requests will 404 on the Vercel origin. Set `API_PROXY_TARGET` before building and redeploy after changing it.

No database, JWT, cookie, OAuth, Stripe, ImgBB, or AI secrets belong in this repository or any `NEXT_PUBLIC_*` variable. Configure them on the Server (see `../server/.env.example` and `../server/README.md`).

---

## Development Commands

```powershell
npm run dev          # Start the Next.js development server
npm run build        # Production build
npm run start        # Start the production server after build
npm run lint         # ESLint
npm run test         # Full Vitest suite
npx tsc --noEmit     # Strict TypeScript check
```

Focus a single test file while developing:

```powershell
npx vitest run tests/api-proxy-config.test.ts
```

Tests use mocked HTTP/fetch and synthetic fixtures; they do not require real credentials or external services. The final verification results for a working tree should be taken from the actual command run in that tree.

---

## Deployment (Vercel Client + Render API)

The Render upstream is deployment-specific and is not stored in this repository. These are the required settings; deployment itself is outside this repository's local changes.

### Vercel project settings

No `vercel.json` is required; Vercel auto-detects the Next.js framework. Use these project settings:

- Root directory: `client`
- Framework preset: Next.js
- Install command: `npm ci`
- Build command: `npm run build`
- Node.js version: 24.x (supported Next.js 16 runtime; minimum Node.js `>=20.9.0`)
- Environment variable (Production and Preview): `NEXT_PUBLIC_API_BASE_URL=/api/v1`
- Server-side environment variable (Production and Preview): `API_PROXY_TARGET=https://<render-service-origin>` (replace the placeholder with the real Render service origin; bare origin only). Set it before the build that serves traffic; changing it requires a new deployment.
- Existing live URL reference from the assignment brief: `https://caresync-health.vercel.app` — **not verified** by this repository; verify the deployed build separately.

Deployment steps: connect the `CareSync-Client` repository, set the root directory and environment variables above, deploy, then run the manual smoke-test checklist against the deployed Vercel + Render pair.

### Render API settings relevant to this client

Configure these on the Server (see `../server/README.md` and `../server/.env.example`):

- `CORS_ORIGINS=https://caresync-health.vercel.app` (use the actual verified client origin)
- `GOOGLE_OAUTH_REDIRECT_URI=https://caresync-health.vercel.app/api/v1/auth/google/callback` when OAuth uses the same-origin proxy, with the identical URI registered in Google Cloud
- `STRIPE_CHECKOUT_SUCCESS_URL=https://caresync-health.vercel.app/payments/success?session_id={CHECKOUT_SESSION_ID}`
- `STRIPE_CHECKOUT_CANCEL_URL=https://caresync-health.vercel.app/payments/cancel`
- Stripe webhook endpoint (configured in Stripe, called directly on Render): `https://<render-service-origin>/api/v1/payments/stripe/webhook`
- Leave `AUTH_COOKIE_DOMAIN` unset for the Vercel-proxy topology; cookies stay host-only on the Vercel origin.
- Server secrets and values belong in the Render dashboard, never in this repository.

After deployment, verify direct route reloads, login refresh persistence for all roles, Google OAuth, Stripe Test Mode success/cancel/fail and webhook confirmation, ImgBB upload, AI chat, and the absence of CORS/404/504 errors in browser DevTools.

---

## Authentication and External Integrations

- **Access token:** short-lived JWT kept only in memory; refresh on reload uses the Server's HttpOnly refresh cookie.
- **CSRF:** refresh/logout mutations send `credentials: "include"` and the readable `caresync_csrf` cookie value in `X-CSRF-Token`. Same-origin proxying keeps that cookie readable by this origin.
- **Google OAuth:** button starts the Server OAuth flow. The Server owns the client secret, PKCE/state handling, and callback. Live OAuth requires Google Cloud credentials and an exact registered redirect URI; it is not verified by local unit tests.
- **Stripe:** the client never handles card data or Stripe secret keys. The Server creates Checkout sessions; the client redirects to the returned URL and verifies payment status through the API on the result pages. Use Stripe Test Mode for evaluation.
- **ImgBB:** profile image uploads go through Server validation and the Server's ImgBB key; the client does not hold the ImgBB secret.
- **CareSync AI:** the chat page calls patient-authenticated Server endpoints. The Server owns the AI key, provider configuration, safety instructions, and medical disclaimers.

---

## Test Credentials

**Status: NEEDS VERIFICATION.** No credential below has been verified against the live deployment during local source/documentation work. Real credentials are never committed to this repository.

| Role | Email | Password | Status |
|---|---|---|---|
| Admin | `admin@caresync.com` | `Admin@1234` | Assignment-brief credentials; **not verified** against the live URL. The one-time `bootstrap:admin` CLI in the Server repository can provision a different admin in an authorized environment. |
| Operator / Doctor | `<operator-email>` | `<operator-password>` | **Placeholder — supply after authorized provisioning.** Register through the operator flow and approve/verify the operator in the target environment; not seeded by this repository. |
| Patient | `<patient-email>` | `<patient-password>` | **Placeholder — supply after authorized provisioning.** Register through the patient flow or use an account created by an authorized operator in the target environment. |

Do not treat placeholder or unverified credentials as working. Do not create production accounts or commit real `.env` secrets as part of documentation work.

---

## Remaining Manual Deliverables

- **Explanation video:** `caresync-explanation-video.mp4` is required by the assignment. It is not included in this repository and must be recorded from the actual running application.
- **Verified live deployment and credentials:** verify the Vercel deployment, Render API, seeded/admin-bootstrapped data, and all three role logins before claiming them as working.
- **Official social/X profile URL:** not present in the project; the footer keeps a clearly labelled placeholder until the user supplies a real URL.
- **Support hotline/email:** not present in the project; the Contact page directs users to the support-ticket form until verified contact details are supplied.

---

## Related Documentation

- Server setup, API, environment variables, deployment, and runbooks: `../server/README.md`
- Server environment template: `../server/.env.example`
- Operational runbooks in `../server`: `INDEX_MIGRATION_RUNBOOK.md`, `PAYMENT_RECOVERY_RUNBOOK.md`, `STALE_HOLD_SWEEP_RUNBOOK.md`, `BMDC_VERIFICATION_RUNBOOK.md`, `DOCTOR_DIRECTORY_PHASE5.md`, `REAL_DOCTOR_DATA_PHASE4.md`
