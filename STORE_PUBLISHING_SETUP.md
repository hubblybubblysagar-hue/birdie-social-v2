# Store Publishing Setup (Owner Actions)

This checklist captures exactly what you need to do outside the codebase for App Store and Play Store publishing.

## Identifiers Confirmed In Repo

- iOS bundle id: `com.trybirdiesocial.app`
- Android package: `com.trybirdiesocial.app`

These identifiers are configured in:
- `mobile/app.json`
- `.env.example` (`GOOGLE_PLAY_PACKAGE_NAME`)

## Apple Developer Account (Owner Action)

1. Enroll at Apple Developer Program.
2. Create App ID: `com.trybirdiesocial.app`.
3. Create App Store Connect app record using the same bundle id.
4. Add app metadata:
   - app name
   - subtitle
   - privacy policy URL
   - support URL
   - screenshots and description
5. Prepare compliance declarations:
   - encryption
   - privacy nutrition labels
   - age rating

## Google Play Console (Owner Action)

1. Create Google Play Console account.
2. Create app with package name: `com.trybirdiesocial.app`.
3. Complete Play policies:
   - data safety
   - app access instructions
   - content rating
4. Prepare store listing:
   - short and full description
   - screenshots, feature graphic, icon

## Credentials You Will Need Later

- Apple Team ID
- App Store Connect API key (optional but recommended for CI submit)
- Google service account JSON for Play submission automation

## Billing Product Planning (for Premium)

You do not need to create this now for phase-1 launch, but reserve names:

- iOS product ids:
  - `premium.monthly`
  - `premium.annual`
- Android subscription ids:
  - `premium_monthly`
  - `premium_annual`
