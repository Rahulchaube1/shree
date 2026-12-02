# Qknow by EverestQ

Qknow is an account-based research workspace with cited answers, Discover, Finance, Sectors, Spaces, Tasks, Pages, and a media studio. The Next.js app runs on Vercel at [qknow.everestqai.com](https://qknow.everestqai.com).

## Sector data sources

The Sectors directory is available at `/sectors`. Each workspace identifies the publisher, reporting period and original record. Scoreboards, forecasts and other time-sensitive views refresh while the tab is visible. Each overview brings together its featured source, two related tools and the publisher’s guidance. The source check compares the displayed fields with a fresh publisher response and records the check time. Saved searches and individual records are scoped to the signed-in account on the current device.

The public catalogues work without an end-user API key. Travel compares exact-date public fares from booking sites and airlines without traveller credentials. An approved server-side `SKYSCANNER_API_KEY` enables Skyscanner live agent offers. Production `AMADEUS_CLIENT_ID` and `AMADEUS_CLIENT_SECRET` enable Amadeus Flight Offers Search. Published fares and inventory quotes identify their source and currency. Airport directory records, dated route-board listings and provider booking links also work independently. A server-side `QKNOWS_GITHUB_TOKEN` is optional for higher GitHub repository-search quotas.

## Sign-in and storage

Qknow sends users to EverestQ Account for Google signup and sign-in. The account service returns a single-use code bound to a PKCE verifier. Qknow keeps its own session in a host-only HTTP-only cookie. Account data, indexed documents, and generated media are stored in the account service’s Qknow PostgreSQL schema. The application does not write private user data to its deployment filesystem. Pre-account databases remain on their original machines.

## Run the app

Use Node 24 and Yarn Classic. Run `yarn install --frozen-lockfile --ignore-scripts`, then `yarn build` and `yarn start`. For development, run `yarn dev`. In the Vercel project the install and build commands are configured in `vercel.json`.

For local full-stack development, run the companion EverestQ Account app on port 16741 with its Google configuration, a local PostgreSQL database and the Qknow schema from `prisma/sql/qknow.sql`. Use `QKNOW_TEST_LOOPBACK=1` on both local services, and forward the account hostname to that local service in your test browser. Open Qknow at `http://localhost:3000`. Production accepts only the registered Qknow HTTPS callbacks.

Qknow uses the Vercel AI Gateway project identity for its built-in assistant and image generation. A local development deployment can use `AI_GATEWAY_API_KEY`. `QKNOW_CHAT_MODEL` and `QKNOW_IMAGE_MODEL` select Gateway models. The Models picker refreshes public catalogs from Vercel AI Gateway, OpenRouter, Hugging Face Inference Providers, and models.dev. It lists provider offerings, pricing, and access. The Hugging Face Hub view also searches public model cards by name and task. Gateway chat models use the project identity. Compatible providers accept an account-specific API key. Choose **Use a model ID** for a private or newly released chat model your provider grants you access to. Other model types and provider-specific runtimes link to their provider documentation. Self-hosted operators can enable their own Ollama, LM Studio, or Lemonade instance with `OLLAMA_BASE_URL`, `LM_STUDIO_BASE_URL`, or `LEMONADE_BASE_URL`. Optional `SEARXNG_API_URL` enables a managed search instance. Built-in search also uses public feeds and scholarly databases.

Ready to chat follows Vercel’s public free-credit eligibility list. After adding paid Gateway credits, an operator can set `QKNOW_GATEWAY_TIER=paid` to enable the funded catalog. Models in the Free price filter still use the service identity and zero token pricing.


The source builds on the MIT-licensed Vane search project. Its copyright notice is in [LICENSE](LICENSE). The bundled typefaces include their Open Font Licenses in [public/brand/fonts](public/brand/fonts).
