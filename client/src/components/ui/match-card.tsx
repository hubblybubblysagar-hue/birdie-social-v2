import { Match, Message, PublicProfile } from '@/types/chat';

interface MatchCardProps {
  match: Match;
  profile: PublicProfile | null;
  lastMessage?: Message;
  unreadCount: number;
  onOpen: () => void;
  onTeeTime: () => void;
  onProfileClick?: (profile: PublicProfile) => void;
}

export function MatchCard({ match, profile, lastMessage, unreadCount, onOpen, onTeeTime, onProfileClick }: MatchCardProps) {
  if (!profile) return null;

  const displayName = profile.fullName || profile.name;
  const profilePhoto = profile.photos?.[0] || profile.profilePicture;

  // Determine if this is a new match with no messages
  const isNewMatch = !lastMessage;
  const displayMessage = isNewMatch ? "Start chatting now!" : (lastMessage?.body || "");

  return (
    <div
      className="bg-white rounded-lg shadow-sm border border-gray-100 cursor-pointer hover:shadow-md transition-shadow duration-200 mb-2 mx-4"
      role="button"
      tabIndex={0}
      aria-label={`Open chat with ${displayName}`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="flex items-center p-3">
        {/* Profile Picture */}
        <div className="flex-shrink-0 mr-3">
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (profile && onProfileClick) {
                onProfileClick(profile);
              }
            }}
            className="focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-full"
            aria-label={`View ${displayName}'s profile`}
          >
            <img
              src={profilePhoto || `https://ui-avatars.com/api/?name=${displayName}&background=random`}
              alt={`${displayName}'s photo`}
              className="w-12 h-12 rounded-full object-cover hover:opacity-80 transition-opacity"
              loading="lazy"
            />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-medium text-gray-900 truncate">
                {displayName}
                {profile.age && <span className="text-gray-500">, {profile.age}</span>}
              </h3>
            </div>

            {/* Your Turn Badge */}
            <div className="ml-2 flex-shrink-0">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                Your Turn
              </span>
            </div>
          </div>

          {/* Message Preview */}
          <p className={`text-sm mt-1 truncate ${isNewMatch ? 'text-blue-600 font-medium' : 'text-gray-600'}`}>
            {displayMessage}
          </p>
        </div>
      </div>
    </div>
  );
}
