/**
 * Notification Service for Birdie Social
 * Handles browser/device push notifications and mobile WebView bridge
 */

import { NotificationPreferences } from '@/components/ui/notification-settings-sheet';

// Types for the notification service
export type NotificationType = 'newMatches' | 'newMessages' | 'teeTimeInvitations' | 'profileInteractions' | 'appNotifications';

export interface PushNotificationPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: Record<string, unknown>;
  type: NotificationType;
}

export interface NotificationPermissionState {
  permission: NotificationPermission | 'unsupported' | 'webview';
  isSupported: boolean;
  isWebView: boolean;
}

// Extend Window interface for React Native WebView
declare global {
  interface Window {
    ReactNativeWebView?: {
      postMessage: (message: string) => void;
    };
  }
}

// Storage key for notification preferences
const PREFERENCES_KEY = 'birdie-notification-preferences';
const PUSH_TOKEN_KEY = 'birdie-push-token';

/**
 * Check if running in a React Native WebView
 */
export function isWebView(): boolean {
  return typeof window !== 'undefined' && window.ReactNativeWebView !== undefined;
}

/**
 * Check if browser notifications are supported
 */
export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/**
 * Get current notification permission state
 */
export function getPermissionState(): NotificationPermissionState {
  if (isWebView()) {
    return {
      permission: 'webview',
      isSupported: true,
      isWebView: true,
    };
  }

  if (!isNotificationSupported()) {
    return {
      permission: 'unsupported',
      isSupported: false,
      isWebView: false,
    };
  }

  return {
    permission: Notification.permission,
    isSupported: true,
    isWebView: false,
  };
}

/**
 * Request notification permission from the browser
 */
export async function requestNotificationPermission(): Promise<NotificationPermission | 'webview' | 'unsupported'> {
  const state = getPermissionState();
  
  if (state.isWebView) {
    // Request permission through the mobile app
    return new Promise((resolve) => {
      const requestId = Date.now().toString();
      
      const handleMessage = (event: MessageEvent) => {
        if (event.data?.type === 'NOTIFICATION_PERMISSION_RESPONSE' && event.data.requestId === requestId) {
          window.removeEventListener('message', handleMessage);
          resolve(event.data.granted ? 'granted' : 'denied');
        }
      };
      
      window.addEventListener('message', handleMessage);
      
      window.ReactNativeWebView?.postMessage(JSON.stringify({
        type: 'REQUEST_NOTIFICATION_PERMISSION',
        requestId,
      }));
      
      // Timeout fallback
      setTimeout(() => {
        window.removeEventListener('message', handleMessage);
        resolve('granted'); // Assume granted if no response (WebView might not implement this)
      }, 5000);
    });
  }

  if (!state.isSupported) {
    return 'unsupported';
  }

  // Browser notification permission request
  try {
    const permission = await Notification.requestPermission();
    return permission;
  } catch (error) {
    console.error('Error requesting notification permission:', error);
    return 'denied';
  }
}

/**
 * Get notification preferences from localStorage
 */
export function getNotificationPreferences(): NotificationPreferences {
  const defaultPreferences: NotificationPreferences = {
    newMatches: true,
    newMessages: true,
    teeTimeInvitations: true,
    profileInteractions: true,
    appNotifications: false,
  };

  try {
    const saved = localStorage.getItem(PREFERENCES_KEY);
    if (saved) {
      return { ...defaultPreferences, ...JSON.parse(saved) };
    }
  } catch (error) {
    console.warn('Failed to load notification preferences:', error);
  }

  return defaultPreferences;
}

/**
 * Save notification preferences to localStorage and optionally to server
 */
export async function saveNotificationPreferences(
  preferences: NotificationPreferences,
  syncToServer: boolean = true
): Promise<void> {
  localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));

  if (syncToServer) {
    try {
      await fetch('/api/notification-preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(preferences),
      });
    } catch (error) {
      console.warn('Failed to sync notification preferences to server:', error);
    }
  }
}

/**
 * Check if a notification type is enabled in user preferences
 */
export function isNotificationEnabled(type: NotificationType): boolean {
  const preferences = getNotificationPreferences();
  return preferences[type] ?? false;
}

/**
 * Send a local notification (browser or WebView)
 */
export async function sendLocalNotification(payload: PushNotificationPayload): Promise<boolean> {
  // Check if this notification type is enabled
  if (!isNotificationEnabled(payload.type)) {
    console.log(`Notification type "${payload.type}" is disabled by user preferences`);
    return false;
  }

  const state = getPermissionState();

  if (state.isWebView) {
    // Send notification through the mobile app
    window.ReactNativeWebView?.postMessage(JSON.stringify({
      type: 'SHOW_LOCAL_NOTIFICATION',
      payload: {
        title: payload.title,
        body: payload.body,
        data: {
          ...payload.data,
          notificationType: payload.type,
        },
      },
    }));
    return true;
  }

  if (!state.isSupported || state.permission !== 'granted') {
    console.log('Notifications not supported or permission not granted');
    return false;
  }

  // Create browser notification
  try {
    const notification = new Notification(payload.title, {
      body: payload.body,
      icon: payload.icon || '/birdie-icon.png',
      badge: payload.badge,
      tag: payload.tag,
      data: payload.data,
    });

    // Auto close after 5 seconds
    setTimeout(() => notification.close(), 5000);

    // Handle click
    notification.onclick = () => {
      window.focus();
      notification.close();
      
      // Navigate based on notification type
      if (payload.data?.url) {
        window.location.href = payload.data.url as string;
      }
    };

    return true;
  } catch (error) {
    console.error('Error creating notification:', error);
    return false;
  }
}

/**
 * Register push token with the server
 */
export async function registerPushToken(token: string): Promise<boolean> {
  try {
    const response = await fetch('/api/push-tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ token, platform: isWebView() ? 'mobile' : 'web' }),
    });

    if (response.ok) {
      localStorage.setItem(PUSH_TOKEN_KEY, token);
      return true;
    }
    return false;
  } catch (error) {
    console.error('Error registering push token:', error);
    return false;
  }
}

/**
 * Remove push token from server (on logout)
 */
export async function unregisterPushToken(): Promise<void> {
  const token = localStorage.getItem(PUSH_TOKEN_KEY);
  if (!token) return;

  try {
    await fetch('/api/push-tokens', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ token }),
    });
    localStorage.removeItem(PUSH_TOKEN_KEY);
  } catch (error) {
    console.warn('Error unregistering push token:', error);
  }
}

/**
 * Initialize notification system and listen for push token from mobile app
 */
export function initializeNotifications(): () => void {
  const handleMessage = (event: MessageEvent) => {
    // Handle push token from mobile app
    if (event.data?.type === 'PUSH_TOKEN') {
      registerPushToken(event.data.token);
    }

    // Handle notification tap from mobile app
    if (event.data?.type === 'NOTIFICATION_TAP') {
      const data = event.data.data;
      if (data?.url) {
        window.location.href = data.url;
      }
    }
  };

  window.addEventListener('message', handleMessage);

  // Request push token from mobile app if in WebView
  if (isWebView()) {
    window.ReactNativeWebView?.postMessage(JSON.stringify({
      type: 'GET_PUSH_TOKEN',
    }));
  }

  // Return cleanup function
  return () => {
    window.removeEventListener('message', handleMessage);
  };
}

// Notification helper functions for specific events
export const NotificationHelpers = {
  /**
   * Send notification for a new match
   */
  newMatch: (matchName: string, matchId?: string) => {
    return sendLocalNotification({
      title: 'New Match! 🎉',
      body: `You matched with ${matchName}! Start a conversation now.`,
      type: 'newMatches',
      tag: `match-${matchId}`,
      data: { url: '/matches', matchId },
    });
  },

  /**
   * Send notification for a new message
   */
  newMessage: (senderName: string, preview: string, matchId?: string) => {
    const truncatedPreview = preview.length > 50 ? preview.substring(0, 47) + '...' : preview;
    return sendLocalNotification({
      title: `Message from ${senderName}`,
      body: truncatedPreview,
      type: 'newMessages',
      tag: `message-${matchId}`,
      data: { url: '/matches', matchId },
    });
  },

  /**
   * Send notification for a tee time invitation
   */
  teeTimeInvitation: (inviterName: string, courseName: string, date: string, teeTimeId?: number) => {
    return sendLocalNotification({
      title: 'Tee Time Invitation ⛳',
      body: `${inviterName} invited you to play at ${courseName} on ${date}`,
      type: 'teeTimeInvitations',
      tag: `teetime-${teeTimeId}`,
      data: { url: '/tee-times', teeTimeId },
    });
  },

  /**
   * Send notification for tee time confirmation
   */
  teeTimeConfirmed: (courseName: string, date: string, teeTimeId?: number) => {
    return sendLocalNotification({
      title: 'Tee Time Confirmed! ✅',
      body: `Your tee time at ${courseName} on ${date} has been confirmed`,
      type: 'teeTimeInvitations',
      tag: `teetime-confirmed-${teeTimeId}`,
      data: { url: '/tee-times', teeTimeId },
    });
  },

  /**
   * Send notification for profile like
   */
  profileLike: (likerName: string) => {
    return sendLocalNotification({
      title: 'Someone Liked You! 💚',
      body: `${likerName} liked your profile`,
      type: 'profileInteractions',
      tag: 'profile-like',
      data: { url: '/' },
    });
  },

  /**
   * Send notification for profile view
   */
  profileView: (viewerName: string) => {
    return sendLocalNotification({
      title: 'Profile View',
      body: `${viewerName} viewed your profile`,
      type: 'profileInteractions',
      tag: 'profile-view',
      data: { url: '/' },
    });
  },

  /**
   * Send notification for post tag
   */
  postTag: (taggerName: string, postId?: number) => {
    return sendLocalNotification({
      title: 'You were tagged! 📸',
      body: `${taggerName} tagged you in a post`,
      type: 'profileInteractions',
      tag: `post-tag-${postId}`,
      data: { url: '/feed', postId },
    });
  },

  /**
   * Send notification for post like
   */
  postLike: (likerName: string, postId?: number) => {
    return sendLocalNotification({
      title: 'New Like',
      body: `${likerName} liked your post`,
      type: 'profileInteractions',
      tag: `post-like-${postId}`,
      data: { url: '/feed', postId },
    });
  },

  /**
   * Send notification for post comment
   */
  postComment: (commenterName: string, preview: string, postId?: number) => {
    const truncatedPreview = preview.length > 40 ? preview.substring(0, 37) + '...' : preview;
    return sendLocalNotification({
      title: `${commenterName} commented`,
      body: truncatedPreview,
      type: 'profileInteractions',
      tag: `post-comment-${postId}`,
      data: { url: '/feed', postId },
    });
  },

  /**
   * Send app update notification
   */
  appUpdate: (title: string, body: string) => {
    return sendLocalNotification({
      title,
      body,
      type: 'appNotifications',
      tag: 'app-update',
      data: {},
    });
  },
};





