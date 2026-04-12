# <project-name> Web Dashboard

This directory contains the command dashboard for `<project-name>`.

The dashboard is the responder-facing surface of the system. It receives delivered packets through Supabase Realtime, renders them in a live operational view, and combines them with hazard intelligence for dispatch and situational awareness.

## Responsibilities

- subscribe to live emergency packets from Supabase Realtime
- render packet status, triage, and provenance in an operations view
- visualise incidents on a Mapbox-based dashboard
- correlate incoming packets with live hazard overlays
- support dispatch-oriented monitoring of the response picture

## Stack

- Next.js 16
- React 19
- Mapbox GL
- Supabase

## Run

```bash
npm install
npm run dev
```

For the full project overview, architecture, and environment setup, see the root [README](../README.md).
