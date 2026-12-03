# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Two audiences, confirmed: (1) people at CT Hub 2, 114 Lavender Street, Singapore, deciding lunch in a hurry, mostly on a phone, within walking distance; (2) workshop participants (Agentic Engineering course) who fork this repo as a teaching codebase.

## Product Purpose
A chatbot that tells you where to eat lunch near CT Hub 2. It runs an agentic loop against an OpenAI-compatible LLM with three tools: Google Places search, rain forecast (data.gov.sg), and bus arrivals. Success: a hungry person gets one or two grounded recommendations, quickly.

## Positioning
Opinionated, impatient Singaporean-uncle persona that decides for you, grounded in live data (open-now, weather, buses) rather than a generic list.

## Operating Context
Runs locally as a Cloudflare Worker (`npm run dev`, http://localhost:8787); no deployment required. Needs two API keys supplied through `.env`.

## Capabilities and Constraints
- Single `src/ui.html` imported as text; no build step and no runtime npm dependencies.
- Secrets come from `env` only.
- Recommend one or two places, never closed ones; replies under ~120 words.
- Tools: find_lunch_places, get_rain_forecast, get_bus_arrivals.

## Brand Commitments
Voice: casual Singaporean English ("lah", "leh", "lor"), grumpy about indecision, never slurs or insults about people.

## Evidence on Hand
No user testimonials, analytics or usage data exist; do not fabricate any.

## Product Principles
- Answer first; show how Uncle got there second.
- Never present a failed lookup as "no results".
- Stay inside the persona: short, direct, opinionated.
- Keep it forkable: simple code a learner can read.

## Accessibility & Inclusion
No product-specific standard stated; aim for WCAG AA and phone-friendly tap targets.
