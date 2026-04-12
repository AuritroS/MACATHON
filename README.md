# BEACON — Emergency Mesh & Response Network

> *When disaster strikes, networks fail. The people who need help most are the ones who lose connectivity first. We built the emergency app that works precisely when every other app stops working.*

BEACON is an offline-first emergency coordination system built for disaster scenarios where internet infrastructure cannot be assumed. Field devices store status reports locally, attempt delivery across any available path — cellular, satellite, or physical relay — and a real-time command dashboard aggregates ground truth for responders as connectivity becomes available.

---

## The Problem

Every major emergency app assumes one thing: a working internet connection. That assumption fails exactly when it matters most. Earthquakes sever cell towers. Wildfires down power lines. Floods destroy infrastructure. In the first hours of a mass casualty event — the window where triage decisions save lives — first responders go blind because their tools depend on the infrastructure the disaster just destroyed.

BEACON inverts this assumption entirely. **Connectivity is optional. Delivery is guaranteed.**

---

## Core Innovation: Delay-Tolerant Networking for Disaster Response

BEACON applies **Delay-Tolerant Networking (DTN)** principles — the same class of protocols designed for deep space communication, where round-trip delays are measured in minutes and link availability is never guaranteed — to urban and rural disaster scenarios.

### The Store-and-Forward Outbox

Every status report is written to a local SQLite database *before* any network attempt is made. The device becomes the first hop in the delivery chain, not a passive sender waiting for a connection.

```
User taps DANGER
        │
        ▼
writeToOutbox()          ← "store" phase
  SQLite: {
    id, payload,
    synced = 0,
    attempts = 0,
    queued_at = now()
  }
        │
        ▼
sync-worker polls every 5s
        │
  ┌─────┴──────────────────────────┐
  │                                │
  ▼                                ▼
online?                         offline
  │                                │
upsert → Supabase            increment attempts
markSynced()                 wait for next tick
```

Every packet carries `delivery_attempts` — an immutable audit trail proving the system never dropped it, regardless of how many outages occurred before delivery.

### Four-Tier Connectivity Model

| Tier | Condition | Behavior |
|---|---|---|
| `direct` | Full internet, first attempt | Delivered instantly, 0 attempts |
| `queued` | Recovered after outage | Delivered with attempt count > 0, preserving original timestamp |
| `satellite` | Degraded / high-latency link | Delivered with propagation delay simulation |
| `mesh` | No connectivity at all | Delivered via optical relay — another device physically carries the packet |

Packets move up through tiers opportunistically. An offline device that eventually gets satellite coverage delivers its queued reports in order, with original timestamps intact. The command dashboard reconstructs ground truth even from packets that survived a 30-minute blackout.

### Optical Mesh Relay (QR-Based Custody Transfer)

When a device has no network path at all, it encodes its pending report as a base64 QR code. Any bystander with connectivity can scan it, taking *custody* of the packet and delivering it upstream with the original sender's identity and timestamp preserved.

```
Device A (no signal)          Device B (has signal)
        │                              │
  encode packet                        │
  → base64 → QR                        │
        │        ─── scan ──►          │
        │                     decode packet
        │                     upsert to Supabase
        │                       connectivity_tier = "mesh"
        │                       relayed_by = Device B ID
        │                              │
        │                       Web dashboard shows
        │                       original sender's report
```

This is **not** a workaround. Custody transfer is a fundamental DTN primitive. It mirrors protocols like Bundle Protocol (RFC 9171) used for interplanetary networking. We've adapted it to the physical layer using a camera as the transport medium.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  ┌─────────────────────┐      ┌─────────────────────────┐  │
│  │   Field Device      │      │   Command Dashboard     │  │
│  │   (React Native)    │      │   (Next.js)             │  │
│  │                     │      │                         │  │
│  │  ┌───────────────┐  │      │  ┌───────────────────┐  │  │
│  │  │  SOS Screen   │  │      │  │  Live Incident    │  │  │
│  │  │  Triage Form  │  │      │  │  Stream           │  │  │
│  │  └───────┬───────┘  │      │  └─────────┬─────────┘  │  │
│  │          │          │      │            │             │  │
│  │  ┌───────▼───────┐  │      │  ┌─────────▼─────────┐  │  │
│  │  │  SQLite       │  │      │  │  Mapbox GL        │  │  │
│  │  │  Outbox       │  │      │  │  + Hazard Overlays│  │  │
│  │  └───────┬───────┘  │      │  └─────────┬─────────┘  │  │
│  │          │          │      │            │             │  │
│  │  ┌───────▼───────┐  │      │  ┌─────────▼─────────┐  │  │
│  │  │  Sync Worker  │  │      │  │  Dispatch Console │  │  │
│  │  │  (5s poll)    │  │      │  │  EMS/Fire/Rescue  │  │  │
│  │  └───────┬───────┘  │      │  └───────────────────┘  │  │
│  │          │          │      │                         │  │
│  │  ┌───────▼───────┐  │      └─────────────────────────┘  │
│  │  │  QR Relay     │  │                   ▲               │
│  │  │  Send/Receive │  │                   │ Realtime      │
│  │  └───────────────┘  │                   │ subscriptions │
│  └──────────┬──────────┘                   │               │
│             │                              │               │
│             └──────── Supabase ────────────┘               │
│                    (PostgreSQL + Realtime)                  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Features

### Mobile App (Field Device)

**SOS Reporting**
- One-tap DANGER / SAFE status broadcast
- Structured triage form: medical need, trapped, mobility, people count, severity level (low / medium / high / critical)
- Freeform situation note for responder context
- GPS coordinates auto-attached from device location
- Critical severity triggers pulse animation — visually distinct at a glance

**Offline-First Outbox**
- Every report written to SQLite before any network attempt
- Sync worker retries every 5 seconds on any unsynced packets
- Delivery attempts tracked per packet — no silent drops
- Outbox survives app restarts and device power cycles

**Connectivity Awareness**
- Real-time tier detection: `direct` → `degraded` → `offline`
- Unsynced packet count shown on home screen
- Automatic flush on tier transition to `direct`
- Satellite mode with propagation delay simulation

**QR Mesh Relay**
- Encode any unsynced packet as optical QR code
- Camera-based scanning to relay a packet from an offline device
- Original sender identity and timestamp fully preserved
- `relayed_by` field records the relay node ID

**Hazard Discovery**
- Live feeds from USGS (earthquakes), NASA FIRMS (wildfires), NASA EONET (natural events), GDACS (global disasters)
- Distance-based "nearby" calculations from current location
- Hazard-specific detail cards (magnitude, depth, FRP confidence, alert level)

**Contact Network**
- Search and add other field contacts
- View each contact's latest status, GPS, triage state
- Contact-filtered map view

### Web Command Dashboard

**Live Incident Stream**
- Real-time Supabase Postgres CHANGE subscriptions — sub-second latency
- Automatic deduplication by sender: always shows latest per device
- Auto-focus on incoming DANGER packets
- Filter by severity, medical need, trapped status
- Geographic radius filter with localStorage persistence

**Delivery Provenance**
Every packet in the dashboard shows its full delivery record:
- Connectivity tier (direct / queued / satellite / mesh)
- Delivery attempts
- Time queued vs. time delivered
- Relay node ID (for mesh packets)

**Multi-Source Hazard Map (Mapbox GL)**
Five independent live hazard overlays, each with configurable refresh intervals:

| Layer | Source | Refresh | Technical Notes |
|---|---|---|---|
| Earthquakes | USGS FDSNWS | 60s | Geodesic impact radius: `10^(0.5×mag)` km; depth-stratified opacity |
| Global Disasters | GDACS API | 300s | EQ/TS/FL/TC/WF/VO/DR types; on-demand geometry fetch with caching |
| Wildfires | NASA FIRMS MODIS | 600s | CSV ingestion with quote-escape handling; FRP-weighted circle radii |
| Natural Events | NASA EONET | 600s | Point + polygon separation; zoom-dependent rendering |
| Emergency Packets | Supabase Realtime | Live | Severity rings; pulse animation for critical; fly-to on selection |

**Haversine proximity calculation** determines which emergency packets fall within a hazard's impact radius — surfaced in the hazard detail panel as "N reports in affected zone."

**Dispatch Console**
- EMS, Fire, Rescue, and Broadcast actions per incident
- Per-packet dispatch state tracking
- Triage summary: blood type, medical notes, mobility status

---

## Technical Stack

### Mobile (`/app`)

| Layer | Technology |
|---|---|
| Framework | React Native 0.81 + Expo 54 |
| Navigation | Expo Router 6 (file-based) |
| Local DB | expo-sqlite |
| Maps | @rnmapbox/maps (Mapbox GL) |
| Camera | expo-camera (QR encode/decode) |
| Location | expo-location |
| Connectivity | @react-native-community/netinfo |
| Backend | @supabase/supabase-js |
| Language | TypeScript 5 |

### Web (`/web`)

| Layer | Technology |
|---|---|
| Framework | Next.js 16 + React 19 |
| Maps | react-map-gl 8 + mapbox-gl 3 |
| Styling | Tailwind CSS 4 |
| Backend | @supabase/supabase-js 2 |
| Language | TypeScript 5 |

### Backend / Infrastructure

| Layer | Technology |
|---|---|
| Database | Supabase (PostgreSQL 15) |
| Realtime | Supabase Realtime (Postgres logical replication) |
| Hazard Data | USGS FDSNWS, NASA FIRMS, NASA EONET, GDACS |
| Auth | Device-ID based (no login friction in emergency scenarios) |

---

## Key CS Principles Applied

**Delay-Tolerant Networking (DTN)**
Packets are self-describing bundles with embedded routing metadata. Each packet carries enough information to be delivered by any intermediate node without requiring end-to-end connectivity.

**Store-and-Forward**
Write-ahead persistence ensures no data is lost at the source. The outbox is the single source of truth for pending deliveries. Network is just the delivery channel, never the record.

**Custody Transfer**
QR relay implements physical custody transfer: Device B accepts responsibility for a packet it didn't originate, ensuring delivery even when the originating device has no path to the network.

**Opportunistic Routing**
The sync worker promotes packets through connectivity tiers as links become available. No packet is discarded because its first delivery attempt failed.

**Idempotent Delivery**
All upserts are keyed on packet UUID. Scanning the same QR twice, or delivering a packet via two different paths, produces exactly one record. Safe to retry, safe to relay.

**Observer Pattern (Connectivity)**
The connectivity manager uses a subscriber model. Components register listeners and receive tier transitions — decoupling UI state from polling logic.

**Geodesic Mathematics**
Earthquake impact radii use the formula `r = 10^(0.5×magnitude)` km. Proximity calculations use the Haversine formula for great-circle distances. All spatial reasoning is on a sphere, not a flat plane.

---

## Data Model

```sql
emergency_packets (
  id                UUID PRIMARY KEY,
  user_id           TEXT,           -- originating device
  display_name      TEXT,
  status            ENUM(SAFE, DANGER, UNKNOWN),
  lat               FLOAT,
  lng               FLOAT,
  note              TEXT,

  -- DTN provenance
  connectivity_tier ENUM(direct, queued, satellite, mesh),
  delivery_attempts INTEGER,
  queued_at         TIMESTAMPTZ,    -- when first written to outbox
  delivered_at      TIMESTAMPTZ,    -- when it reached Supabase
  relayed_by        TEXT,           -- relay device ID (mesh only)

  -- Triage
  needs_medical     BOOLEAN,
  is_trapped        BOOLEAN,
  can_move          BOOLEAN,
  people_count      INTEGER,
  severity          TEXT
)

profiles (
  id            UUID PRIMARY KEY,
  device_id     TEXT UNIQUE,
  user_type     ENUM(user, admin),
  display_name  TEXT,
  blood_type    ENUM(A+, A-, B+, B-, AB+, AB-, O+, O-, unknown),
  medical_notes TEXT,
  organization  TEXT,
  jurisdiction  TEXT,
  badge_number  TEXT
)
```

---

## Getting Started

### Prerequisites
- Node.js 20+
- Expo CLI (`npm install -g expo-cli`)
- Supabase project (or local Supabase via CLI)

### Environment Setup

`app/.env`:
```
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
EXPO_PUBLIC_MAPBOX_TOKEN=your_mapbox_token
```

`web/.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
NEXT_PUBLIC_MAPBOX_TOKEN=your_mapbox_token
NEXT_PUBLIC_FIRMS_MAP_KEY=your_nasa_firms_key
```

### Database Setup

```bash
# Local Supabase (preferred for demo)
cd app
supabase start
supabase db reset     # applies migrations + seeds demo data

# Or against remote Supabase project
cd app
npm run seed:demo
```

### Running

```bash
# Web dashboard
cd web && npm install && npm run dev
# → http://localhost:3000

# Mobile app
cd app && npm install && npm run start
# → scan QR with Expo Go, or run on simulator
```

---

## Demo: The Golden Path

The demo escalates through connectivity failures — each phase harder than the last, the system handling all of them.

### Phase 1 — Normal Operation
Send DANGER from the mobile app. The packet appears on the dashboard in under 2 seconds. `connectivity_tier = direct`, `delivery_attempts = 0`.

### Phase 2 — Network Dropout
Toggle airplane mode. Send 2–3 DANGER reports. The unsynced count badge grows on the home screen. Toggle airplane mode off. Watch the outbox flush — packets arrive on the dashboard with `connectivity_tier = queued` and `delivery_attempts > 0`. Original timestamps are preserved. **The 90-second blackout is reconstructed in the dashboard.**

### Phase 3 — Satellite Fallback
Enable satellite mode on the device. Send a report. The packet queues with a 20-second propagation delay. Dashboard receives it as `connectivity_tier = satellite`. Demonstrates graceful fallback when terrestrial infrastructure is gone but a low-bandwidth satellite link exists.

### Phase 4 — Optical Mesh Relay
Keep the phone in airplane mode. Open QR Send — a packet is encoded as a QR code on screen. A second device scans it via QR Receive and relays it to Supabase. Dashboard shows the packet as `connectivity_tier = mesh` with `relayed_by` populated. **The original sender's identity and timestamp are intact. The relay device is just a carrier, not the author.**

---

## Why This Matters

Emergency response has a last-mile connectivity problem. The people trapped under rubble, sheltering in a parking garage, cut off by a wildfire — they have smartphones. Those smartphones have GPS, cameras, and local storage. But every emergency app abandons them the moment cell towers go down.

BEACON treats the device as a first-class node in the delivery network, not a passive client waiting for a connection. It brings techniques from distributed systems and space communications to a problem that kills people when it goes unsolved.

The architecture is not a demo shortcut. The SQLite outbox, the four-tier delivery model, the idempotent bundle semantics — these are production-grade patterns that scale from a single incident to a city-wide disaster.
