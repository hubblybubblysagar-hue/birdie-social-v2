import { Bell } from 'lucide-react';
import { Link } from 'wouter';
import birdieLogoUrl from '@/assets/birdie-logo.svg';

interface AppHeaderProps {
  title?: string;
  showNotifications?: boolean;
  onNotificationsClick?: () => void;
}

export function AppHeader({ 
  title = "Birdie Social", 
  showNotifications = true,
  onNotificationsClick
}: AppHeaderProps) {
  return (
    <header className="fixed top-0 left-0 right-0 max-w-md mx-auto z-30 bg-white shadow-md safe-area-top">
      <div className="flex items-center justify-between p-4">
        <Link href="/">
          <a className="flex items-center">
            <img
              src={birdieLogoUrl}
              alt="Birdie Social Logo"
              className="h-8 w-8 mr-2"
            />
            <h1 className="text-xl font-montserrat font-bold text-primary">{title}</h1>
          </a>
        </Link>
        
        {showNotifications && (
          <div className="flex items-center">
            <button
              className="ml-4 text-primary hover:text-primary/80 transition-colors w-8 h-8 rounded-full hover:bg-primary/10 flex items-center justify-center"
              onClick={onNotificationsClick}
              aria-label="Open notification settings"
            >
              <Bell className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
