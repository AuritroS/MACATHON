# <project-name> Mobile App

This directory contains the field app for `<project-name>`.

The mobile app is responsible for collecting emergency reports at the edge of the network and keeping them durable until delivery succeeds. It handles report capture, local persistence, connectivity-aware retry, and QR-based relay between devices.

## Responsibilities

- capture `DANGER` / `SAFE` status and triage details
- attach location and packet metadata at source
- write packets to the local `expo-sqlite` outbox
- monitor connectivity state
- retry delivery through `direct`, `queued`, `satellite`, and `mesh` paths
- support QR send and receive for device-to-device relay

## Stack

- React Native 0.81
- Expo 54
- Expo Router
- `expo-sqlite`
- `expo-camera`
- `expo-location`
- `@react-native-community/netinfo`
- Supabase

## Run

```bash
npm install
npm run start
```

For the full system overview, architecture, and environment setup, see the root [README](../README.md).
