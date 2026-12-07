# CrownHub

**Where Beauty Meets Opportunity.** Vote. Crown. Celebrate.

CrownHub is an existing Next.js 16 App Router application for pageant events, contestant registration, ticketing, and paid voting. It uses TypeScript, Supabase, Tailwind CSS, and QR codes.

## Local setup

Use Node.js 22 or newer, then run these commands from the project directory:

```powershell
npm ci
Copy-Item .env.example .env.local
```

Edit `.env.local` with your Supabase project values and Daraja sandbox credentials. Start the app with:

```powershell
npm run dev
```

Open `http://localhost:3000`. The public header has separate **Events**, **Tickets**, and **Voting** buttons. The organizer button opens sign in. Run `npm test`, `npm run lint`, and `npm run build` to check the project.

Contestants register from an event's registration link. Registration endpoints use the App Router `route.ts` convention and save entries for organizer review.

## Supabase

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for browser-safe reads. Set `SUPABASE_SERVICE_ROLE_KEY` only in the server environment. Never rename the service-role key with a `NEXT_PUBLIC_` prefix or commit real credentials.

The current app expects its existing `events`, `contest_categories`, `contestants`, `transactions`, and `tickets` tables, the public `images` Storage bucket, and the `fulfil_transaction` RPC. There is no checked-in schema or database function definition. Obtain the deployed schema and function definition before applying migrations or relying on database guarantees.

The email configured by `ADMIN_EMAIL` is the full-access administrator. Other authenticated Supabase users use the organizer workspace and can create, edit, publish, and manage only events whose `organizer_id` is their auth user ID. They can add and edit contestant categories, review contestants, and inspect payment activity. Event deletion is available when the event has no contestants, categories, payments, or tickets; events with operational records must be set to draft to preserve those records. Organizer data requests use the user's cookie-authenticated Supabase client so existing RLS policies remain active. The deployed RLS policies must allow organizers to read and manage their own events and related records; those policies are not defined in this repository and must be verified in the deployed project.

The following four policies were applied and tested in the deployed Supabase project. They permit authenticated organizers to insert and delete contestant photos and event posters only in folders belonging to their events. Each policy is guarded by its name in `pg_policies`; the block is safe to run if any or all policies already exist and leaves existing definitions unchanged. This is documentation only and is not executed by the application or build.

```sql
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Organizers upload photos for their own events'
  ) THEN
    CREATE POLICY "Organizers upload photos for their own events"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
      bucket_id = 'images'
      AND (storage.foldername(name))[1] = 'events'
      AND (storage.foldername(name))[3] = 'contestants'
      AND EXISTS (
        SELECT 1
        FROM public.events
        WHERE events.id::text = (storage.foldername(name))[2]
          AND events.organizer_id = auth.uid()
      )
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Organizers delete photos for their own events'
  ) THEN
    CREATE POLICY "Organizers delete photos for their own events"
    ON storage.objects
    FOR DELETE
    TO authenticated
    USING (
      bucket_id = 'images'
      AND (storage.foldername(name))[1] = 'events'
      AND (storage.foldername(name))[3] = 'contestants'
      AND EXISTS (
        SELECT 1
        FROM public.events
        WHERE events.id::text = (storage.foldername(name))[2]
          AND events.organizer_id = auth.uid()
      )
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Organizers upload posters for their own events'
  ) THEN
    CREATE POLICY "Organizers upload posters for their own events"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
      bucket_id = 'images'
      AND (storage.foldername(name))[1] = 'events'
      AND (storage.foldername(name))[3] = 'poster'
      AND EXISTS (
        SELECT 1
        FROM public.events
        WHERE events.id::text = (storage.foldername(name))[2]
          AND events.organizer_id = auth.uid()
      )
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Organizers delete posters for their own events'
  ) THEN
    CREATE POLICY "Organizers delete posters for their own events"
    ON storage.objects
    FOR DELETE
    TO authenticated
    USING (
      bucket_id = 'images'
      AND (storage.foldername(name))[1] = 'events'
      AND (storage.foldername(name))[3] = 'poster'
      AND EXISTS (
        SELECT 1
        FROM public.events
        WHERE events.id::text = (storage.foldername(name))[2]
          AND events.organizer_id = auth.uid()
      )
    );
  END IF;
END
$$;
```

## Daraja sandbox

1. Create or sign in to an account at the [Safaricom Daraja developer portal](https://developer.safaricom.co.ke/).
2. Create a sandbox app and enable the M-Pesa Express (Lipa Na M-Pesa Online) API for it.
3. Copy the sandbox consumer key and consumer secret into `DARAJA_CONSUMER_KEY` and `DARAJA_CONSUMER_SECRET`.
4. Use the sandbox shortcode and passkey supplied for the sandbox app in `DARAJA_SHORTCODE` and `DARAJA_PASSKEY`.
5. Set `DARAJA_ENV=sandbox`. Set `DARAJA_TRANSACTION_TYPE=CustomerPayBillOnline` for a PayBill or `CustomerBuyGoodsOnline` for a Till. Configure `DARAJA_CALLBACK_URL` as a publicly reachable HTTPS URL ending in `/api/payments/daraja/callback`.
6. Run the app on a public HTTPS development URL, use a Daraja-supported sandbox test MSISDN, and test accepted, cancelled, failed, delayed, and duplicate callback cases. Check the transaction and ticket/vote records after each case.

The server gets an OAuth token, submits an STK Push request using the configured PayBill/Till transaction type, records the returned `CheckoutRequestID` in the existing `transactions.provider_ref`, and waits for the callback. A successful callback is checked against the transaction amount, phone, and stored checkout reference; checkout status is queried with Daraja before calling `fulfil_transaction`. STK Push acceptance alone is not a payment success. Daraja rejection details are logged server-side to help diagnose shortcode, transaction type, callback URL, or credential configuration.

Do not set `DARAJA_ENV=production` until Safaricom has approved production credentials and the production shortcode/passkey and HTTPS callback have been configured and tested. Production credentials are not included in this repository.

## Current integration limits

- The deployed database function body, full table constraints, and policies are not present in this repository. The callback uses the existing `fulfil_transaction(p_tx, p_receipt)` contract, but end-to-end idempotence and atomic vote/ticket creation must be verified against the deployed function before release.
- The public registration page uses default guidance and reads each event's configured categories. The deployed category and registration columns must match the schema expected by the app.
- No Daraja credentials are included. Sandbox requests and callbacks require the operator to configure credentials and a reachable HTTPS callback URL.
- There is no Cour Fest seed or event record in this repository. Events are stored in the connected Supabase project; remove any existing Cour Fest record from the organizer Events page if it is still present there. The app intentionally preserves events with ticket, payment, contestant, or category records instead of cascading destructive deletes.
