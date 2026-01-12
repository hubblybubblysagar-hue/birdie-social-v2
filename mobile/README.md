# Birdie Social - Mobile App Setup

This mobile app uses a WebView to display the web version of Birdie Social in Expo Go.

## Prerequisites

1. **Expo Go** app installed on your phone ([iOS](https://apps.apple.com/app/expo-go/id982107779) | [Android](https://play.google.com/store/apps/details?id=host.exp.exponent))
2. **Development server** running on your computer
3. **Same WiFi network** - Both your phone and computer must be on the same WiFi

## Setup Instructions

### Step 1: Find Your Computer's Local IP Address

**On Windows:**
```bash
ipconfig
```
Look for "IPv4 Address" under your active network adapter (usually something like `192.168.1.XXX` or `192.168.0.XXX`)

**On Mac/Linux:**
```bash
ifconfig
```
Look for "inet" address under your active network interface

### Step 2: Update the Mobile App Configuration

1. Open `mobile/App.tsx`
2. Find line 27 where it says `return 'http://192.168.12.72:5000';`
3. Replace `192.168.12.72` with your computer's IP address from Step 1

Example:
```typescript
return 'http://192.168.1.100:5000';  // Use YOUR IP here
```

### Step 3: Start the Development Server

From the **root directory** of the project (not the mobile folder):
```bash
npm run dev
```

This will start the server on `http://0.0.0.0:5000` making it accessible from your mobile device.

### Step 4: Start the Expo App

From the **mobile directory**:
```bash
cd mobile
npm start
```

This will show a QR code in your terminal.

### Step 5: Open in Expo Go

1. Open the **Expo Go** app on your phone
2. Scan the QR code from the terminal
3. Wait for the app to load
4. You should see the Birdie Social web app

## Troubleshooting

### Blank Screen or "Connection Error"

1. **Check the server is running**: Make sure `npm run dev` is running in the root directory
2. **Verify the IP address**: The IP in `mobile/App.tsx` must match your computer's current local IP
3. **Same network**: Both devices must be on the same WiFi network
4. **Firewall**: Windows Firewall might be blocking port 5000. You may need to allow it
5. **Check the URL**: The error screen will show what URL it's trying to connect to

### "Unable to Connect to Development Server"

- Try restarting the Expo development server (`npm start` in mobile folder)
- Make sure you're not using a VPN
- Try disabling Windows Firewall temporarily to test

### "Network Error" in WebView

- Verify the backend server is accessible by opening `http://YOUR_IP:5000` in your phone's browser
- If that doesn't work, there's likely a firewall or network issue

## How It Works

The mobile app uses React Native WebView to embed the full web version of Birdie Social. This approach allows you to:

- Use the existing web codebase without modifications
- Share authentication and state between web and mobile
- Maintain a single codebase for features

The WebView connects to your development server on port 5000, which serves both the API and the React client.

## Production Notes

For production, you would:
1. Deploy the web app to a public URL (e.g., `https://birdiesocial.com`)
2. Update `App.tsx` to point to that URL instead of a local IP
3. Build a standalone app with `eas build` (Expo Application Services)

## Development Tips

- The app will automatically try to detect your computer's IP from Expo's dev server
- If that fails, it falls back to the hardcoded IP in the code
- Loading and error states now show helpful messages
- The WebView has JavaScript and DOM storage enabled for full functionality

