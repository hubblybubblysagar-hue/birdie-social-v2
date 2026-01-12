import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, Text, ActivityIndicator, Platform, Animated } from 'react-native';
import { WebView } from 'react-native-webview';
import { useState, useRef, useEffect } from 'react';
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import { Video, AVPlaybackStatus, ResizeMode } from 'expo-av';

export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locationPermission, setLocationPermission] = useState<boolean | null>(null);
  const [showIntroVideo, setShowIntroVideo] = useState(true);
  const [videoStatus, setVideoStatus] = useState<AVPlaybackStatus | null>(null);
  const [videoOpacity] = useState(new Animated.Value(1));
  const [videoStartTime] = useState(Date.now());
  const webViewRef = useRef<WebView>(null);

  // Get the server URL - automatically uses the same IP that Expo/Metro uses
  // This means if Expo Go can load your app, the WebView can reach the backend
  const getServerUrl = () => {
    // Backend REST API port (matches server/index.ts -> 5000)
    const SERVER_PORT = 5000;

    // Option 1: Use environment variable if set (for Cloudflare/ngrok tunnels)
    const envUrl = process.env.EXPO_PUBLIC_SERVER_URL;
    if (envUrl && typeof envUrl === 'string') {
      return envUrl.replace(/\/+$/, '');
    }

    // Option 2: Auto-detect IP from Expo's hostUri (same IP that delivered this JS bundle)
    // This works because if Expo Go reached Metro, it can likely reach port 5000 too
    if (Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient') {
      const hostUri = Constants.expoConfig?.hostUri;
      if (hostUri) {
        const host = hostUri.split(':')[0];
        console.log(`Auto-detected host from Expo: ${host}`);
        return `http://${host}:${SERVER_PORT}`;
      }
    }

    // Option 3: Fallback for web or when hostUri unavailable
    // On web, localhost works; on device, this will fail (but we should have hostUri)
    if (Platform.OS === 'web') {
      return `http://localhost:${SERVER_PORT}`;
    }

    // Last resort fallback - this IP should be updated if auto-detection fails
    console.warn('Could not auto-detect server IP, using fallback');
    return `http://192.168.1.100:${SERVER_PORT}`;
  };

  const serverUrl = getServerUrl();
  console.log('Connecting to server URL:', serverUrl);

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

  const handleWebViewMessage = async (event: any) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);

      if (message.type === 'GET_LOCATION') {
        const locationData = await getCurrentLocation();
        webViewRef.current?.injectJavaScript(`
          window.postMessage(${JSON.stringify({
            type: 'LOCATION_RESPONSE',
            requestId: message.requestId,
            ...locationData
          })}, '*');
        `);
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

    setError(`Cannot connect to ${serverUrl}.${details}

Make sure:
1. Your development server is running (npm run dev)
2. Your phone and computer are on the same WiFi network
3. Update the IP address in mobile/App.tsx to your computer's local IP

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
          <Text style={styles.urlText}>{serverUrl}</Text>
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
          source={{ uri: serverUrl }}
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
});
