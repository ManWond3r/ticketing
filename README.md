# CrownHub

**Where Beauty Meets Opportunity.** Vote. Crown. Celebrate.

CrownHub is an existing Next.js 16 App Router application for pageant events, contestant registration, ticketing, and paid voting. It uses TypeScript, Supabase, Tailwind CSS, and QR codes.

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the Supabase values.
3. Configure a Daraja sandbox app and complete the Daraja values below.
4. Start with `npm run dev`.

Run the checks with `npm test`, `npm run lint`, and `npm run build`.

## Supabase

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for browser-safe reads. Set `SUPABASE_SERVICE_ROLE_KEY` only in the server environment. Never rename the service-role key with a `NEXT_PUBLIC_` prefix or commit real credentials.

The current app expects its existing `events`, `contest_categories`, `contestants`, `transactions`, and `tickets` tables, the public `images` Storage bucket, and the `fulfil_transaction` RPC. There is no checked-in schema or database function definition. Obtain the deployed schema and function definition before applying migrations or relying on database guarantees.

## Daraja sandbox

1. Create or sign in to an account at the [Safaricom Daraja developer portal](https://developer.safaricom.co.ke/).
2. Create a sandbox app and enable the M-Pesa Express (Lipa Na M-Pesa Online) API for it.
3. Copy the sandbox consumer key and consumer secret into `DARAJA_CONSUMER_KEY` and `DARAJA_CONSUMER_SECRET`.
4. Use the sandbox shortcode and passkey supplied for the sandbox app in `DARAJA_SHORTCODE` and `DARAJA_PASSKEY`.
5. Set `DARAJA_ENV=sandbox` and configure `DARAJA_CALLBACK_URL` as a publicly reachable HTTPS URL ending in `/api/payments/daraja/callback`.
6. Run the app on a public HTTPS development URL, use a Daraja-supported sandbox test MSISDN, and test accepted, cancelled, failed, delayed, and duplicate callback cases. Check the transaction and ticket/vote records after each case.

The server gets an OAuth token, submits an STK Push request, records the returned `CheckoutRequestID` in the existing `transactions.provider_ref`, and waits for the callback. A successful callback is checked against the transaction amount, phone, and stored checkout reference; checkout status is queried with Daraja before calling `fulfil_transaction`. STK Push acceptance alone is not a payment success.

Do not set `DARAJA_ENV=production` until Safaricom has approved production credentials and the production shortcode/passkey and HTTPS callback have been configured and tested. Production credentials are not included in this repository.

## Current integration limits

- The deployed database function body, full table constraints, and policies are not present in this repository. The callback uses the existing `fulfil_transaction(p_tx, p_receipt)` contract, but end-to-end idempotence and atomic vote/ticket creation must be verified against the deployed function before release.
- Organizer-configured registration instructions and event category administration require a schema review. The public registration page currently shows default guidance and reads the event's configured categories.
- No Daraja credentials are included. Sandbox requests and callbacks require the operator to configure credentials and a reachable HTTPS callback URL.
