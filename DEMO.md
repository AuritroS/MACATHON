# Golden Demo Path

This repo now has a deterministic demo baseline for the mobile-to-web emergency flow.

## 1. Bootstrap the data

For local Supabase:

```bash
cd app
supabase db reset
```

`app/supabase/seed.sql` will load:

- 6 demo profiles
- a small contact graph
- 5 realistic packets with mixed `direct`, `mesh`, `satellite`, and `queued` delivery paths

For any configured Supabase project from `app/.env`:

```bash
cd app
npm run seed:demo
```

This runs `app/scripts/seed-data.ts` and reseeds the same scenario over the API.

## 2. Start the apps

Web dashboard:

```bash
cd web
npm run dev
```

Mobile app:

```bash
cd app
npm run start
```

## 3. Walk the golden path

1. Open the web dashboard and confirm the seeded scenario is visible.
2. In the mobile app, open `Profile` and set the sender identity if you want the live packet to show a custom name instead of a device label.
3. Tap `DANGER`.
4. Fill in triage details and add a short note describing the situation.
5. Tap `TRANSMIT REPORT`.
6. If the device is online, the packet should land in Supabase and appear on the web dashboard in realtime.
7. If you want to demo the relay path instead, leave the original sender offline, open `QR Send` on that device, then scan from another device via `QR Receive`. The relayed packet will upsert with `connectivity_tier = mesh` and `relayed_by` populated.

## 4. What changed for the demo

- The web dashboard now computes GPS coverage correctly and boots into a meaningful selected incident instead of an empty overview state.
- New danger packets are auto-focused in the web app so the live handoff is obvious during the demo.
- The mobile triage flow now supports freeform situation notes, which makes the dashboard detail view read like an actual incident instead of a bare status flag set.
