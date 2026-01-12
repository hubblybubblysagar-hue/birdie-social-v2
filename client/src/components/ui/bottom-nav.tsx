import { useLocation, Link } from 'wouter';
import { Home, Heart, Calendar, Newspaper, User } from 'lucide-react';

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
}

export function BottomNav() {
  const [location] = useLocation();
  
  const navItems: NavItem[] = [
    {
      label: 'Home',
      path: '/',
      icon: <Home className="text-xl" />
    },
    {
      label: 'Matches',
      path: '/matches',
      icon: <Heart className="text-xl" />
    },
    {
      label: 'Tee Times',
      path: '/tee-times',
      icon: <Calendar className="text-xl" />
    },
    {
      label: 'Feed',
      path: '/feed',
      icon: <Newspaper className="text-xl" />
    },
    {
      label: 'Profile',
      path: '/profile',
      icon: <User className="text-xl" />
    },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 max-w-[480px] mx-auto bg-white/95 backdrop-blur-sm border-t border-gray-200 z-30 shadow-lg">
      <div className="flex justify-around">
        {navItems.map((item) => (
          <Link
            key={item.path}
            href={item.path}
          >
            <a className={`relative flex flex-col items-center py-3 px-4 transition-all duration-200 ${
              location === item.path
                ? 'text-primary scale-105'
                : 'text-gray-500 hover:text-gray-700'
            }`}>
              <div className={`relative p-1 rounded-lg transition-all duration-200 ${
                location === item.path ? 'bg-primary/10' : ''
              }`}>
                {item.icon}
              </div>
              <span className="text-xs mt-1 font-medium">{item.label}</span>
            </a>
          </Link>
        ))}
      </div>
    </nav>
  );
}
