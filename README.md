# Techwired Solutions

The business website at [techwiredsolutions.com.np](https://www.techwiredsolutions.com.np/), built with Next.js 16, React 19, Tailwind CSS 4 and Lenis.

The original scroll-scrubbed film and three featured product stories remain intact. A directly accessible catalog showcases six products: Linkypot, Krisearch, Gharbari, Gym Engine, Dashain Cards and Staywired. Client work includes KhelHub Nepal, EasyMoto, ChillPill, Amicus and Aryal Farm.

## Development

Use Node.js 20.9+ and the lockfile:

```sh
npm ci
npm run dev
```

Copy `.env.example` to `.env.local` only when configuring integrations. Never commit credentials.

```sh
npm run lint
npx tsc --noEmit
npm run build
```

If local Turbopack process startup fails on Windows, verify with `npx next build --webpack`. Production retains the standard build command. Google Fonts are fetched at build time and need network access.

## Content and presentation

- `lib/site.ts`: shared product/client catalog and destination links.
- `components/journey/beats.ts`: film overlay timing and stats.
- `components/journey/Nav.tsx`: hero actions and persistent navigation.
- `components/journey/ProductCatalog.tsx`: all six products and client work.
- `public/journey/journey.mp4`: scroll-scrubbed background; smaller mobile version and static reduced-motion fallback alongside it.
- `public/images/work/`: product previews. Staywired uses the fictional public demo, not an authenticated customer workspace.

Dashain Cards is available as a web app; Android is described as coming soon, with no invented Play Store link. Staywired includes a direct public-demo link.

## Hybrid site assistant

`components/Assistant.tsx` uses the curated knowledge in `lib/assistant.ts` for product, pricing-process and contact questions. These answers run in the visitor's browser, without sending chat text to a provider. The guide handles English, Nepali script and common Romanized Nepali phrases; it does not claim general language understanding.

For broader questions, configure **both** `GEMINI_API_KEY` and `GEMINI_MODEL` in Vercel's server environment, then redeploy. Select an active model supporting [Gemini generateContent](https://ai.google.dev/api/generate-content). No new SDK is needed. Visitors explicitly opt in before unmatched questions are sent to Google Gemini; only the current question is sent, without browser history or previous chat turns. Responses identify whether they came from the guide or AI. The guide continues to work when AI is disconnected, rate-limited or unavailable.

The API validates message size/type and origin, limits output and timeouts, and uses a per-instance AI request guard. Set provider quotas and Vercel Firewall limits for a deployment-wide usage budget; the memory guard is not a global rate limit. Do not send sensitive information. Chat is not persisted by this application; hosting/provider retention is governed by their settings and policies. AI cannot book, purchase, submit forms or guarantee prices.

## Existing integrations

Contact form: `POST /api/contact` uses Resend when configured, with the existing mail-client fallback otherwise. See `.env.example`.

Dashain Cards: preserve `DASHAIN_CARDS_ORIGIN` in the deployed environment. `next.config.ts` proxies `/dashaincards/:path*` to that origin, so this site can keep serving the separate game. This update does not replace its application or change the proxy.
