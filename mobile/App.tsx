import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, Text, ActivityIndicator, Platform, Animated } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { useState, useRef, useEffect, useMemo } from 'react';
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import { Video, AVPlaybackStatus, ResizeMode } from 'expo-av';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';

type BridgeMessage =
  | { type: 'GET_LOCATION'; requestId?: string }
  | { type: 'WEB_AUTH_TOKEN'; token?: string | null };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!Device.isDevice) {
    console.warn('Push notifications require a physical device');
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#10b981',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    console.warn('Push notification permission denied');
    return null;
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as any).easConfig?.projectId;
  if (!projectId) {
    console.warn('Missing EAS project ID; cannot fetch Expo push token');
    return null;
  }

  const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
  return tokenResponse.data ?? null;
}

export default function App() {
  const isExpoGoRuntime =
    Constants.appOwnership === 'expo' ||
    Constants.executionEnvironment === 'storeClient';
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locationPermission, setLocationPermission] = useState<boolean | null>(null);
  const [showIntroVideo, setShowIntroVideo] = useState(!isExpoGoRuntime);
  const [videoStatus, setVideoStatus] = useState<AVPlaybackStatus | null>(null);
  const [videoOpacity] = useState(new Animated.Value(1));
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [pushRegistrationState, setPushRegistrationState] = useState<'idle' | 'success' | 'failed'>('idle');
  const webViewRef = useRef<WebView>(null);
  const lastRegisteredPushTokenRef = useRef<string | null>(null);
  const pushRegistrationInFlightRef = useRef(false);

  const appBaseUrl = useMemo(() => {
    // Backend REST API port (matches server/index.ts -> 5000)
    const SERVER_PORT = 5000;

    const isStandalone = Constants.executionEnvironment === 'standalone';

    const extractHost = (value?: string | null) => {
      if (!value || typeof value !== 'string') return null;
      return value.split(':')[0] || null;
    };

    // Option 1: Explicit production/dev base URL
    const envUrl = process.env.EXPO_PUBLIC_SERVER_URL;
    if (envUrl && typeof envUrl === 'string') {
      return envUrl.replace(/\/+$/, '');
    }

    // For standalone builds we must use env-provided URL.
    if (isStandalone) {
      return null;
    }

    // Option 2: Auto-detect local host in Expo Go dev.
    if (Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient') {
      const hostFromExpoConfig = extractHost(Constants.expoConfig?.hostUri);
      const hostFromManifest = extractHost((Constants as any).manifest?.debuggerHost);
      const hostFromManifest2 = extractHost((Constants as any).manifest2?.extra?.expoGo?.debuggerHost);
      const detectedHost = hostFromExpoConfig || hostFromManifest || hostFromManifest2;
      if (detectedHost) {
        console.log(`Auto-detected host from Expo runtime: ${detectedHost}`);
        return `http://${detectedHost}:${SERVER_PORT}`;
      }
    }

    // Option 3: Fallback for web or simulator dev.
    if (Platform.OS === 'web') {
      return `http://localhost:${SERVER_PORT}`;
    }

    console.warn('Could not auto-detect server IP; falling back to localhost. Set EXPO_PUBLIC_SERVER_URL for physical devices.');
    return `http://localhost:${SERVER_PORT}`;
  }, []);

  useEffect(() => {
    if (appBaseUrl) {
      console.log('Connecting to app URL:', appBaseUrl);
      return;
    }
    setError(
      'Missing EXPO_PUBLIC_SERVER_URL for production build.\n\nSet this env var to your deployed app URL (for example: https://app.birdiesocial.com) in EAS build profile env settings.'
    );
    setIsLoading(false);
  }, [appBaseUrl]);

  // Handle video playback completion with fade animation
  useEffect(() => {
    if (videoStatus && videoStatus.isLoaded) {
      // Check if video just finished
      if (videoStatus.didJustFinish) {
        triggerFadeAnimation();
      }
      // Fallback: Check if video is at or near the end (within 100ms)
      else if (videoStatus.positionMillis && videoStatus.durationMillis &&
               videoStatus.durationMillis > 0 &&
               videoStatus.positionMillis >= videoStatus.durationMillis - 100) {
        triggerFadeAnimation();
      }
    }
  }, [videoStatus, videoOpacity]);

  const triggerFadeAnimation = () => {
    // Fade out the video over 0.5 seconds
    Animated.timing(videoOpacity, {
      toValue: 0,
      duration: 500,
      useNativeDriver: true,
    }).start(() => {
      // Hide video completely after fade
      setShowIntroVideo(false);
      // Reset opacity for next time (if needed)
      videoOpacity.setValue(1);
    });
  };

  // Fallback: Auto-hide video after 30 seconds in case completion detection fails
  useEffect(() => {
    if (showIntroVideo) {
      const timeout = setTimeout(() => {
        triggerFadeAnimation();
      }, 30000); // 30 seconds max

      return () => clearTimeout(timeout);
    }
  }, [showIntroVideo]);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setLocationPermission(status === 'granted');
      return status === 'granted';
    } catch (error) {
      console.error('Error requesting location permission:', error);
      setLocationPermission(false);
      return false;
    }
  };

  const getCurrentLocation = async () => {
    try {
      // First ensure we have permission
      const hasPermission = locationPermission === null
        ? await requestLocationPermission()
        : locationPermission;

      if (!hasPermission) {
        return { error: 'Location permission denied' };
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      // Use reverse geocoding to get address
      const geocode = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      if (geocode.length > 0) {
        const address = geocode[0];
        const locationString = [address.city, address.region, address.country]
          .filter(Boolean)
          .join(', ');

        return {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          locationString,
          address: geocode[0]
        };
      }

      return {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        locationString: `${location.coords.latitude.toFixed(4)}, ${location.coords.longitude.toFixed(4)}`
      };
    } catch (error) {
      console.error('Error getting location:', error);
      return { error: 'Failed to get location' };
    }
  };

  const registerPushTokenWithBackend = async (token: string) => {
    if (!appBaseUrl || !authToken) return;
    if (lastRegisteredPushTokenRef.current === token) return;
    if (pushRegistrationInFlightRef.current) return;

    pushRegistrationInFlightRef.current = true;
    try {
      const response = await fetch(`${appBaseUrl}/api/push-tokens`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          token,
          platform: Platform.OS,
          deviceInfo: `${Device.brand ?? 'unknown'} ${Device.modelName ?? ''}`.trim(),
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Push token sync failed: ${response.status} ${errorText}`);
      }

      lastRegisteredPushTokenRef.current = token;
      setPushRegistrationState('success');
    } catch (pushError) {
      console.error('Error registering push token:', pushError);
      setPushRegistrationState('failed');
    } finally {
      pushRegistrationInFlightRef.current = false;
    }
  };

  useEffect(() => {
    if (!authToken || !appBaseUrl) return;

    (async () => {
      try {
        const expoPushToken = await registerForPushNotificationsAsync();
        if (!expoPushToken) return;
        await registerPushTokenWithBackend(expoPushToken);
      } catch (pushError) {
        console.error('Error during push setup flow:', pushError);
        setPushRegistrationState('failed');
      }
    })();
  }, [authToken, appBaseUrl]);

  const handleWebViewMessage = async (event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as BridgeMessage;

      if (message.type === 'GET_LOCATION') {
        const locationData = await getCurrentLocation();
        webViewRef.current?.injectJavaScript(`
          window.postMessage(${JSON.stringify({
            type: 'LOCATION_RESPONSE',
            requestId: message.requestId,
            ...locationData
          })}, '*');
        `);
      } else if (message.type === 'WEB_AUTH_TOKEN') {
        const nextToken = typeof message.token === 'string' && message.token.length > 0 ? message.token : null;
        setAuthToken(nextToken);
        if (!nextToken) {
          lastRegisteredPushTokenRef.current = null;
          setPushRegistrationState('idle');
        }
      }
    } catch (error) {
      console.error('Error handling WebView message:', error);
    }
  };

  const handleError = (nativeEvent?: any) => {
    const detailsParts: string[] = [];
    if (nativeEvent?.description) detailsParts.push(`Description: ${nativeEvent.description}`);
    if (nativeEvent?.code !== undefined) detailsParts.push(`Code: ${nativeEvent.code}`);
    if (nativeEvent?.statusCode !== undefined) detailsParts.push(`HTTP status: ${nativeEvent.statusCode}`);
    if (nativeEvent?.url) detailsParts.push(`URL: ${nativeEvent.url}`);

    const details = detailsParts.length ? `\n\nDetails:\n${detailsParts.join("\n")}\n` : "";

    setError(`Cannot connect to ${appBaseUrl ?? 'configured app URL'}.${details}

Make sure:
1. Your backend server is running and reachable
2. EXPO_PUBLIC_SERVER_URL is set for production builds
3. In local dev, your phone and computer are on the same WiFi network

To find your IP:
• Windows: Run 'ipconfig' and look for IPv4 Address
• Mac/Linux: Run 'ifconfig' and look for inet address`);
    setIsLoading(false);
  };

  return (
    <View style={styles.container}>
      {showIntroVideo && (
        <Animated.View style={[styles.videoContainer, { opacity: videoOpacity }]}>
          <Video
            source={require('./assets/videos/intro.mp4')}
            style={styles.video}
            resizeMode={ResizeMode.COVER}
            shouldPlay={true}
            isLooping={false}
            onPlaybackStatusUpdate={setVideoStatus}
            onError={(error) => {
              console.error('Video playback error:', error);
              // If video fails, skip to login screen
              setShowIntroVideo(false);
            }}
          />
        </Animated.View>
      )}

      {!showIntroVideo && isLoading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#10b981" />
          <Text style={styles.loadingText}>Connecting to server...</Text>
          <Text style={styles.urlText}>{appBaseUrl ?? 'No URL configured'}</Text>
        </View>
      )}
      
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>⚠️ Connection Error</Text>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
      
      {!error && (
        <WebView
          ref={webViewRef}
          source={{ uri: appBaseUrl! }}
          style={styles.webview}
          originWhitelist={["*"]}
          javaScriptEnabled
          domStorageEnabled
          scalesPageToFit={false}
          bounces={false}
          scrollEnabled={true}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="automatic"
          onLoad={() => setIsLoading(false)}
          onError={(e) => handleError(e?.nativeEvent)}
          onHttpError={(e) => handleError(e?.nativeEvent)}
          onMessage={handleWebViewMessage}
          startInLoadingState={true}
          renderLoading={() => (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#10b981" />
            </View>
          )}
        />
      )}
      
      <StatusBar style="auto" />
      {pushRegistrationState === 'failed' && !error && (
        <View style={styles.pushWarning}>
          <Text style={styles.pushWarningText}>Push setup failed. App features still work; notifications may be delayed.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    // Ensure web content sits below the native status bar (especially on iOS)
    paddingTop: Platform.OS === 'ios' ? Constants.statusBarHeight : 0,
  },
  videoContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000', // Black background to ensure full coverage
    zIndex: 10, // Ensure video appears above everything
  },
  video: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  webview: {
    flex: 1,
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    zIndex: 1,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  urlText: {
    marginTop: 8,
    fontSize: 12,
    color: '#999',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#fff',
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#ef4444',
  },
  errorText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  pushWarning: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    backgroundColor: '#fef3c7',
    borderColor: '#f59e0b',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  pushWarningText: {
    color: '#92400e',
    fontSize: 12,
    textAlign: 'center',
  },
});
