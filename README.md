# AquaCycle Smart Solutions

AquaCycle is an Expo React Native mobile application with a Node.js/Express REST API for monitoring household greywater collection and managing water reuse recommendations. It was implemented from the AquaCycle system architecture documentation.

## Implemented Features

- Homeowner authentication and registration
- Storage dashboard with water quality status and alert count
- Live IoT sensor monitoring with simulated telemetry
- Reuse recommendations with automated valve activation
- Treatment and alert history
- Notification and connected-device settings
- Administrator dashboard, user management, device monitoring, reports, and maintenance views
- MySQL schema matching the documented data model

## Technology Stack

- Mobile: React Native with Expo and TypeScript
- API: Node.js and Express
- Authentication: JWT and bcrypt password hashing
- Database design: MySQL schema in `apps/api/db/schema.sql`
- Prototype data: in-memory seeded IoT/device data in `apps/api/src/store.js`

## Install

Requirements:

- Node.js 18 or newer
- Android Studio Emulator or Expo Go

```bash
npm install
```

## Run The API

```bash
npm run api
```

The API listens at `http://localhost:4000/api`.

## Run On Android Emulator

Start an Android Studio emulator first. For the standard Android emulator, `10.0.2.2` routes to the host computer.

PowerShell:

```powershell
$env:EXPO_PUBLIC_API_URL="http://10.0.2.2:4000/api"
npm --workspace apps/mobile run android
```

Git Bash:

```bash
export EXPO_PUBLIC_API_URL="http://10.0.2.2:4000/api"
npm --workspace apps/mobile run android
```

If Expo online checks are unavailable, start Metro offline and press `a` after it opens:

```bash
npm run mobile -- --offline
```

## Demo Accounts

| Role | Email | Password |
| --- | --- | --- |
| Homeowner | `homeowner@aquacycle.app` | `Water123!` |
| Administrator | `admin@aquacycle.app` | `Admin123!` |

## Project Layout

```text
apps/
  api/       Express API, seeded prototype store, MySQL schema
  mobile/    Expo React Native client
```

## Verification

```bash
npm run check
```

This checks API JavaScript syntax and mobile TypeScript compilation.
