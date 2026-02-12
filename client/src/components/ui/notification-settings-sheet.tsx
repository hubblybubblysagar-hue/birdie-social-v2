import { useState, useEffect } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Bell, MessageSquare, Heart, Calendar, Info, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  requestNotificationPermission,
  getPermissionState,
  saveNotificationPreferences,
  initializeNotifications,
  type NotificationPermissionState,
} from '@/lib/notifications';

export interface NotificationPreferences {
  newMatches: boolean;
  newMessages: boolean;
  teeTimeInvitations: boolean;
  profileInteractions: boolean;
  appNotifications: boolean;
}

interface NotificationSettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

const defaultPreferences: NotificationPreferences = {
  newMatches: true,
  newMessages: true,
  teeTimeInvitations: true,
  profileInteractions: true,
  appNotifications: false,
};

export function NotificationSettingsSheet({ isOpen, onClose }: NotificationSettingsSheetProps) {
  const { toast } = useToast();
  const [preferences, setPreferences] = useState<NotificationPreferences>(defaultPreferences);
  const [permissionState, setPermissionState] = useState<NotificationPermissionState | null>(null);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Initialize notifications and load preferences on mount
  useEffect(() => {
    const cleanup = initializeNotifications();
    
    // Load preferences from localStorage
    const saved = localStorage.getItem('birdie-notification-preferences');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setPreferences({ ...defaultPreferences, ...parsed });
      } catch (error) {
        console.warn('Failed to parse notification preferences:', error);
      }
    }

    // Also fetch from server and merge
    fetchServerPreferences();
    
    // Update permission state
    setPermissionState(getPermissionState());

    return cleanup;
  }, []);

  // Fetch preferences from server
  const fetchServerPreferences = async () => {
    try {
      const response = await fetch('/api/notification-preferences', {
        credentials: 'include',
      });
      if (response.ok) {
        const serverPrefs = await response.json();
        setPreferences(prev => ({ ...prev, ...serverPrefs }));
      }
    } catch (error) {
      console.warn('Failed to fetch notification preferences from server:', error);
    }
  };

  // Handle permission request
  const handleRequestPermission = async () => {
    setIsRequestingPermission(true);
    
    try {
      const result = await requestNotificationPermission();
      setPermissionState(getPermissionState());
      
      if (result === 'granted') {
        toast({
          title: 'Notifications Enabled',
          description: 'You will now receive push notifications from Birdie Social.',
        });
      } else if (result === 'denied') {
        toast({
          title: 'Notifications Blocked',
          description: 'Please enable notifications in your browser or device settings.',
          variant: 'destructive',
        });
      } else if (result === 'webview') {
        toast({
          title: 'Notifications Ready',
          description: 'Push notifications are configured for your device.',
        });
      }
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      toast({
        title: 'Error',
        description: 'Failed to request notification permission.',
        variant: 'destructive',
      });
    } finally {
      setIsRequestingPermission(false);
    }
  };

  // Save preferences to localStorage and server when they change
  const updatePreference = async (key: keyof NotificationPreferences, value: boolean) => {
    const newPreferences = { ...preferences, [key]: value };
    setPreferences(newPreferences);
    
    // If enabling a notification type and permission not granted, request permission
    if (value && permissionState?.permission !== 'granted' && permissionState?.permission !== 'webview') {
      const result = await requestNotificationPermission();
      setPermissionState(getPermissionState());
      
      if (result === 'denied') {
        toast({
          title: 'Notifications Blocked',
          description: 'Please enable notifications in your browser settings to receive alerts.',
          variant: 'destructive',
        });
        // Revert the change since permission was denied
        setPreferences(preferences);
        return;
      }
    }
    
    // Save locally first
    localStorage.setItem('birdie-notification-preferences', JSON.stringify(newPreferences));
    
    // Then sync to server
    setIsSyncing(true);
    try {
      await saveNotificationPreferences(newPreferences, true);
    } catch (error) {
      console.warn('Failed to sync preferences:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  const notificationTypes = [
    {
      key: 'newMatches' as keyof NotificationPreferences,
      label: 'New Matches',
      description: 'Get notified when you match with someone',
      icon: Heart,
    },
    {
      key: 'newMessages' as keyof NotificationPreferences,
      label: 'New Messages',
      description: 'Receive notifications for new messages',
      icon: MessageSquare,
    },
    {
      key: 'teeTimeInvitations' as keyof NotificationPreferences,
      label: 'Tee Time Invitations',
      description: 'Alerts for tee time requests and confirmations',
      icon: Calendar,
    },
    {
      key: 'profileInteractions' as keyof NotificationPreferences,
      label: 'Profile Interactions',
      description: 'Notifications for likes and profile views',
      icon: Heart,
    },
    {
      key: 'appNotifications' as keyof NotificationPreferences,
      label: 'App Updates',
      description: 'News, tips, and promotional content',
      icon: Info,
    },
  ];

  // Get permission status UI
  const getPermissionStatusUI = () => {
    if (!permissionState) return null;

    if (permissionState.permission === 'granted' || permissionState.permission === 'webview') {
      return (
        <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
          <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
          <div className="flex-1">
            <p className="text-sm font-medium text-green-800 dark:text-green-300">
              Notifications Enabled
            </p>
            <p className="text-xs text-green-600 dark:text-green-400">
              {permissionState.isWebView 
                ? 'Push notifications are active on your device'
                : 'You will receive browser notifications'}
            </p>
          </div>
        </div>
      );
    }

    if (permissionState.permission === 'denied') {
      return (
        <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
          <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
          <div className="flex-1">
            <p className="text-sm font-medium text-red-800 dark:text-red-300">
              Notifications Blocked
            </p>
            <p className="text-xs text-red-600 dark:text-red-400">
              Enable notifications in your browser or device settings
            </p>
          </div>
        </div>
      );
    }

    if (permissionState.permission === 'unsupported') {
      return (
        <div className="flex items-center gap-2 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
          <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
          <div className="flex-1">
            <p className="text-sm font-medium text-yellow-800 dark:text-yellow-300">
              Notifications Not Supported
            </p>
            <p className="text-xs text-yellow-600 dark:text-yellow-400">
              Your browser doesn't support push notifications
            </p>
          </div>
        </div>
      );
    }

    // Default state - permission not yet requested
    return (
      <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
        <Bell className="h-5 w-5 text-blue-600 dark:text-blue-400" />
        <div className="flex-1">
          <p className="text-sm font-medium text-blue-800 dark:text-blue-300">
            Enable Push Notifications
          </p>
          <p className="text-xs text-blue-600 dark:text-blue-400">
            Stay updated with matches, messages, and tee times
          </p>
        </div>
        <Button
          size="sm"
          onClick={handleRequestPermission}
          disabled={isRequestingPermission}
          className="bg-blue-600 hover:bg-blue-700 text-white"
        >
          {isRequestingPermission ? 'Enabling...' : 'Enable'}
        </Button>
      </div>
    );
  };

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader className="space-y-3">
          <div className="flex items-center space-x-2">
            <Bell className="h-5 w-5 text-primary" />
            <SheetTitle className="text-xl font-montserrat font-bold">Notification Settings</SheetTitle>
          </div>
          <SheetDescription>
            Customize which notifications you'd like to receive
          </SheetDescription>
        </SheetHeader>

        {/* Permission Status */}
        <div className="mt-4">
          {getPermissionStatusUI()}
        </div>

        <Separator className="my-4" />

        <div className="space-y-6">
          {notificationTypes.map((type, index) => {
            const Icon = type.icon;
            const isDisabled = permissionState?.permission === 'denied' || 
                              permissionState?.permission === 'unsupported';
            
            return (
              <div key={type.key}>
                <div className="flex items-center justify-between">
                  <div className="flex items-start space-x-3 flex-1">
                    <Icon className={`h-5 w-5 mt-0.5 flex-shrink-0 ${isDisabled ? 'text-muted-foreground' : 'text-primary'}`} />
                    <div className="flex-1">
                      <Label
                        htmlFor={type.key}
                        className={`text-sm font-medium leading-none peer-disabled:cursor-not-allowed ${isDisabled ? 'text-muted-foreground' : ''}`}
                      >
                        {type.label}
                      </Label>
                      <p className="text-xs text-muted-foreground mt-1">
                        {type.description}
                      </p>
                    </div>
                  </div>
                  <Switch
                    id={type.key}
                    checked={preferences[type.key]}
                    onCheckedChange={(checked) => updatePreference(type.key, checked)}
                    className="ml-3"
                    disabled={isDisabled}
                  />
                </div>
                {index < notificationTypes.length - 1 && (
                  <Separator className="mt-4" />
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-8 pt-4 border-t">
          <p className="text-xs text-muted-foreground text-center">
            {isSyncing ? 'Saving...' : 'Your preferences are saved automatically'}
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
