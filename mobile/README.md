# Birdie Social - Mobile (WebView) Deployment

This app is a native iOS/Android shell that renders the deployed Birdie Social app in a WebView.

## Architecture

- Mobile users install from App Store / Play Store.
- The mobile shell loads `EXPO_PUBLIC_SERVER_URL`.
- The backend at that URL serves both client and API.
- Native layer handles device features (location + push token registration).

## Environment Variables

Create `mobile/.env` from `mobile/.env.example`:

```bash
EXPO_PUBLIC_SERVER_URL=https://app.birdiesocial.com
EAS_PROJECT_ID=your-eas-project-id
```

For EAS builds, set the same variable in EAS profile env (see `mobile/eas.json`).

## Local Development

1. Start backend/client from repo root:

```bash
npm run dev
```

2. Start Expo from `mobile/`:

```bash
npm start
```

3. Open in Expo Go. In dev, the app auto-detects your LAN host when possible.

## Push Notifications (Expo + APNs/FCM)

The mobile shell now:

- obtains device push permission
- retrieves Expo push token (`expo-notifications`)
- syncs token to backend `POST /api/push-tokens` once web auth token is available

Required platform setup:

- iOS/APNs: configure Apple push key/cert in Expo project credentials
- Android/FCM: upload Firebase service account key to Expo project credentials

## EAS Build and Submit

From `mobile/`:

```bash
npm run eas:build:preview
npm run eas:build:prod
```

Submit:

```bash
npm run eas:submit:ios
npm run eas:submit:android
```

Before first production build:

1. Replace placeholder bundle/package IDs in `mobile/app.json` if needed.
2. Set `EAS_PROJECT_ID` (local env and EAS profile env).
3. Set `EXPO_PUBLIC_SERVER_URL` to your production URL in EAS environment settings.
4. Validate env quickly: `npm run validate:env`.

## Troubleshooting

- `Missing EXPO_PUBLIC_SERVER_URL` in production build:
  - set env var in EAS profile or EAS dashboard.
- `Push setup failed` banner:
  - verify EAS project ID and APNs/FCM credentials.
- WebView connection error:
  - verify server URL is live and serving HTTPS.

