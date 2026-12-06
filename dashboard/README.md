This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## AgentLock backend

The browser sends API requests to the frontend's own origin. Next.js proxies `/v1/*`, `/ready`, and `/health` to the backend, which defaults to `http://localhost:8000`. To use another gateway, set `AGENTLOCK_BACKEND_URL` in `.env.local` (for example, `http://192.168.0.131:8000` for a verified private-LAN gateway) and restart Next.js. The backend URL is server-side configuration and is not exposed to browsers. This same-origin proxy keeps session cookies on the frontend origin; for local HTTP development configure the gateway's `AUTH_SECURE_COOKIES=false`, and use secure cookies for HTTPS deployments.

The public `/landing` page includes an interactive architecture overview and a Demo Guide that links to live dashboard workflows. The protected **Battle Arena** (`/simulator`) runs only the backend's fixed fictional Alpha/Omega scenarios.

Sign-in uses `POST /v1/auth/login`; protected dashboard routes validate and refresh the HttpOnly session through `GET /v1/auth/me` and `POST /v1/auth/refresh`. The browser does not store passwords or session tokens.

The dashboard reads overview counts, agent lifecycle state, incidents, logs, metrics, and quarantine data from `/v1/dashboard/*`. Reports use those same responses; audit CSV exports include the latest 100 log records returned by the API, not the complete database history. Settings reads `/ready` and the administrator-only provider, dataset, and synthetic sandbox status endpoints. Browser-only appearance, alarm, and policy-preview preferences do not change backend policy.

The simulator submits only the gateway's fixed synthetic scenarios to `/v1/enterprise/compare`. It uses a client-generated progress UUID, polls at 500 ms intervals (up to 105 seconds), distinguishes decisions from OPA and execution evidence, and refreshes persisted run history after a run. Synthetic reset requires confirmation and does not delete run history. Do not send real customer data or real tool instructions through the simulator.

The API base URL can be checked against the gateway's `/docs` and `/openapi.json` endpoints. For integration details and role requirements, see the repository's `FRONTEND_API_CONTRACT.md`.

When opening the frontend from another device on a LAN, `localhost` in that device's browser points to the device itself. Bind the Next.js server to the LAN interface and configure `AGENTLOCK_BACKEND_URL` with the gateway address reachable from the frontend host. Allow only the exact frontend origin in the gateway and restrict network access to authorized clients. Do not use wildcard origins or disable secure cookies outside local HTTP development.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
