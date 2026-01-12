import { useState, useEffect } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Bell, MessageSquare, Heart, Calendar, Info } from 'lucide-react';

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
  const [preferences, setPreferences] = useState<NotificationPreferences>(defaultPreferences);

  // Load preferences from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('birdie-notification-preferences');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setPreferences({ ...defaultPreferences, ...parsed });
      } catch (error) {
        console.warn('Failed to parse notification preferences:', error);
      }
    }
  }, []);

  // Save preferences to localStorage when they change
  const updatePreference = (key: keyof NotificationPreferences, value: boolean) => {
    const newPreferences = { ...preferences, [key]: value };
    setPreferences(newPreferences);
    localStorage.setItem('birdie-notification-preferences', JSON.stringify(newPreferences));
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

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader className="space-y-3">
          <div className="flex items-center space-x-2">
            <Bell className="h-5 w-5 text-primary" />
            <SheetTitle className="text-xl font-montserrat font-bold">Notification Settings</SheetTitle>
          </div>
          <SheetDescription>
            Customize which notifications you'd like to receive
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {notificationTypes.map((type, index) => {
            const Icon = type.icon;
            return (
              <div key={type.key}>
                <div className="flex items-center justify-between">
                  <div className="flex items-start space-x-3 flex-1">
                    <Icon className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <Label
                        htmlFor={type.key}
                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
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
            Your preferences are saved automatically
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
