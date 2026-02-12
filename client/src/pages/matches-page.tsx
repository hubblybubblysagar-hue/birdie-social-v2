import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppHeader } from '@/components/ui/app-header';
import { BottomNav } from '@/components/ui/bottom-nav';
import { MatchGrid } from '@/components/ui/match-grid';
import { NotificationSettingsSheet } from '@/components/ui/notification-settings-sheet';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useChatStore } from '@/stores/chatStore';
import { Match, Message, PublicProfile } from '@/types/chat';
import { ArrowLeft, Calendar, Send, Users, MessageCircle, UserPlus } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { getMockProfiles } from '@/mocks/chat.mock';
import { TeeTimeProposalSheet } from '@/components/ui/tee-time-proposal-sheet';
import { ProfileDetailSheet } from '@/components/ui/profile-detail-sheet';
import { Course } from '@shared/schema';
import { UserWithProfile } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';

export default function MatchesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeChat, setActiveChat] = useState<Match | null>(null);
  const [messageText, setMessageText] = useState('');
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<'messages' | 'friends'>('messages');
  const [showFriendConfirm, setShowFriendConfirm] = useState(false);
  const [friendToAdd, setFriendToAdd] = useState<PublicProfile | null>(null);
  const [localMessages, setLocalMessages] = useState<Record<string, Message[]>>({});

  // Use chat store for mock data
  const chatStore = useChatStore(user?.id?.toString() || 'current-user');
  const { matches, messagesByMatch, isLoading: matchesLoading, friends, addFriend, isFriend, sendFriendRequest, respondToFriendRequest, simulateIncomingFriendRequest } = chatStore;
  const currentUserId = chatStore.currentUserId;
  const { data: courses = [] } = useQuery<Course[]>({ queryKey: ['/api/courses'] });

  type TeeTimeContext = {
    mode: 'new' | 'counter';
    matchId: string;
    originalProposal?: Message;
  };

  const [teeTimeContext, setTeeTimeContext] = useState<TeeTimeContext | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<UserWithProfile | null>(null);
  const [showProfileDetail, setShowProfileDetail] = useState(false);

  // Get messages for active chat and sort by creation time
  // Use local messages if available, otherwise fall back to chatStore
  const chatMessages = activeChat ? (localMessages[activeChat.id] || messagesByMatch[activeChat.id] || []) : [];
  const messages = [...chatMessages].sort((a, b) =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  const messagesLoading = false; // Mock data loads instantly

  // Sync messages from chat store whenever messagesByMatch changes
  useEffect(() => {
    if (activeChat) {
      const chatStoreMessages = messagesByMatch[activeChat.id] || [];
      
      // Always update localMessages when chat store changes to ensure
      // simulated incoming messages (like tee time proposals) are reflected
      setLocalMessages(prev => {
        const currentLocal = prev[activeChat.id] || [];
        // Only update if store has more messages (new incoming message)
        // This preserves locally-added messages that aren't in store yet
        if (chatStoreMessages.length > currentLocal.length) {
          return {
            ...prev,
            [activeChat.id]: chatStoreMessages
          };
        }
        return prev;
      });
    }
  }, [activeChat?.id, messagesByMatch]);

  // Debug logging
  useEffect(() => {
    console.log('Active chat:', activeChat?.id);
    console.log('Total messages for chat:', messages.length);
    console.log('Local messages keys:', Object.keys(localMessages));
    const localChatMessages = localMessages[activeChat?.id || ''] || [];
    console.log('Local messages for active chat:', localChatMessages.length, 'messages');
    localChatMessages.forEach((msg, index) => {
      console.log(`Message ${index}: ${msg.senderId} - ${msg.body.substring(0, 50)}...`);
    });
  }, [activeChat?.id, messages, localMessages]);

  // Force re-render when messages change
  const [, forceUpdate] = useReducer(x => x + 1, 0);
  useEffect(() => {
    console.log('Messages changed, forcing update');
    forceUpdate();
  }, [messagesByMatch]);

  // Prepare profiles data from the mock profile catalog so we render real names/photos
  const profiles: Record<string, PublicProfile> = useMemo(() => {
    const catalog = getMockProfiles();
    return catalog.reduce<Record<string, PublicProfile>>((acc, profile) => {
      acc[profile.id] = profile;
      return acc;
    }, {});
  }, []);

  // Helper function to check if a profile is matched with current user
  const isProfileMatched = (profile: PublicProfile): boolean => {
    return matches.some(match =>
      (match.userA === currentUserId && match.userB === profile.id) ||
      (match.userB === currentUserId && match.userA === profile.id)
    );
  };

  // Send message handler
  const handleSendMessage = async () => {
    if (!activeChat || !messageText.trim()) return;

    await chatStore.sendMessage(activeChat.id, messageText.trim());
    setMessageText('');

    // Simulate auto-reply after sending a message (demo feature)
    if (Math.random() > 0.5) { // 50% chance for demo
      setTimeout(() => {
        chatStore.simulateAutoReply(activeChat.id, 1500);
      }, 1000);
    }
  };

  // Handle opening chat from match card
  const handleOpenChat = (match: Match) => {
    setActiveChat(match);
    chatStore.openConversation(match.id);
  };

  const handleTeeTime = (match: Match) => {
    setTeeTimeContext({ mode: 'new', matchId: match.id });
  };

  const handleSimulateIncomingProposal = async () => {
    const target = activeChat || matches[0];
    if (!target) return;
    await chatStore.simulateIncomingTeeTime(target.id);
    setActiveChat(target);
  };

  const handleSimulateIncomingFriendRequest = async () => {
    console.log('Simulate Friend clicked');

    // We must be in a chat to simulate a friend request
    if (!activeChat) {
      alert('Please open a chat first!');
      return;
    }

    // Get the other user in this chat
    const otherUserId = activeChat.userA === currentUserId ? activeChat.userB : activeChat.userA;

    // Get the other user's profile
    const otherUserProfile = profiles[otherUserId];
    const otherUserName = otherUserProfile?.fullName || otherUserProfile?.name || 'Someone';

    console.log('Creating simulated friend request from:', otherUserName, 'to current user');

    // Create the friend request message
    const friendRequestMessage: Message = {
      id: `sim-friend-request-${Date.now()}`,
      matchId: activeChat.id,
      senderId: otherUserId, // The other user is "sending" this
      body: `${otherUserName} has sent you a friend request. Would you like to add them as a friend?`,
      createdAt: new Date().toISOString(),
      status: 'sent',
      friendRequest: {
        id: `sim-friend-req-${Date.now()}`,
        requesterId: otherUserId,
        requesterName: otherUserName,
        status: 'pending'
      }
    };

    console.log('Created friend request message:', friendRequestMessage);

    // Add the message to local messages state
    setLocalMessages(prev => {
      const currentMessages = prev[activeChat.id] || [];
      const updatedMessages = [...currentMessages, friendRequestMessage];
      console.log('Messages updated from', currentMessages.length, 'to', updatedMessages.length);
      return {
        ...prev,
        [activeChat.id]: updatedMessages
      };
    });

    console.log('Simulated friend request added to chat');
  };

  const handleNotificationsClick = () => {
    setShowNotificationSettings(true);
  };

  const handleAddFriendClick = (profile: PublicProfile) => {
    console.log('Friend to add:', profile);
    console.log('Current user from auth:', user);
    console.log('Current user ID from chat store:', currentUserId);
    setFriendToAdd(profile);
    setShowFriendConfirm(true);
  };

  const handleConfirmAddFriend = async () => {
    if (friendToAdd && activeChat) {
      // Get the sender's name (current user)
      const currentUserName = user?.fullName || user?.username || 'Alex';

      console.log('Sending friend request to:', friendToAdd.name);
      console.log('Sender name will be:', currentUserName);

      // Send friend request message
      await sendFriendRequest(activeChat.id, currentUserName);

      setFriendToAdd(null);
      setShowFriendConfirm(false);
      toast({
        title: 'Friend request sent!',
        description: `Friend request sent to ${friendToAdd.name}.`,
      });
    }
  };

  const handleCancelAddFriend = () => {
    setFriendToAdd(null);
    setShowFriendConfirm(false);
  };

  const handleFriendRequestResponse = async (message: Message, action: 'accepted' | 'declined') => {
    if (!message.friendRequest) return;

    console.log('handleFriendRequestResponse called with action:', action);

    // First, update the friend request message status
    const messagesWithUpdatedStatus = messages.map(msg =>
      msg.friendRequest?.id === message.friendRequest!.id
        ? {
            ...msg,
            friendRequest: msg.friendRequest ? { ...msg.friendRequest, status: action } : undefined
          }
        : msg
    );

    // Create a response message that goes back to the requester
    const responseMessage: Message = {
      id: `friend-response-${Date.now()}`,
      matchId: message.matchId,
      senderId: currentUserId, // Current user is responding
      body: action === 'accepted'
        ? `Great! I've accepted your friend request. We're now connected! 🤝`
        : `I'm sorry, but I've decided to decline your friend request.`,
      createdAt: new Date().toISOString(),
      status: 'sent'
    };

    console.log('Response message created:', responseMessage);

    // Combine the updated messages with the new response message
    const finalMessages = [...messagesWithUpdatedStatus, responseMessage];

    console.log('Messages updated from', messages.length, 'to', finalMessages.length);
    console.log('Final messages:', finalMessages.map(m => ({ id: m.id, sender: m.senderId, body: m.body.substring(0, 50) })));

    // Update local messages state
    setLocalMessages(prev => ({
      ...prev,
      [message.matchId]: finalMessages
    }));

    console.log('Local messages updated');

    // Handle friendship logic
    if (action === 'accepted') {
      const requesterId = message.friendRequest.requesterId;
      const profiles = getMockProfiles();
      const requesterProfile = profiles.find(p => p.id === requesterId);

      if (requesterProfile && !friends.some(f => f.id === requesterId)) {
        addFriend(requesterProfile);
      }
    }

    // Force re-render by updating the messages state directly
    // This should trigger a re-render of the chat
    console.log('Forcing re-render...');
    setActiveChat({...activeChat});

    // Also try to trigger a messages update
    const updatedMessages = chatStore.messagesByMatch[message.matchId] || [];
    console.log('Current messages in chat after update:', updatedMessages.length);

    const actionText = action === 'accepted' ? 'accepted' : 'declined';
    toast({
      title: `Friend request ${actionText}!`,
      description: action === 'accepted'
        ? `${message.friendRequest.requesterName} has been added to your friends list.`
        : `Friend request from ${message.friendRequest.requesterName} was declined.`,
    });
  };

  const handleProfileClick = (profile: PublicProfile) => {
    // Convert PublicProfile to UserWithProfile format
    const userWithProfile: UserWithProfile = {
      id: parseInt(profile.id),
      username: profile.name.toLowerCase().replace(' ', ''),
      fullName: profile.fullName || profile.name,
      age: profile.age,
      profilePicture: profile.profilePicture,
      profilePhotos: profile.photos,
      bio: profile.bio,
      handicap: profile.handicap,
      skillLevel: profile.skillLevel,
      occupation: profile.occupation,
      gender: profile.gender,
      location: '', // Not available in PublicProfile
      clubMembership: profile.clubMembership,
      createdAt: new Date().toISOString(), // Not available, using current date as placeholder
      profile: {
        preferredCourses: profile.preferredCourses || [],
        availability: profile.availability || [],
        location: '',
        distancePreference: 0,
      },
      distanceMiles: profile.distanceMiles,
    };

    setSelectedProfile(userWithProfile);
    setShowProfileDetail(true);
  };

  const formatDateTime = (value: string) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const handleSubmitTeeTime = async (values: { courseId?: number; courseName: string; date: string; note?: string }) => {
    if (!teeTimeContext) return;
    await chatStore.proposeTeeTime(teeTimeContext.matchId, values);
    setTeeTimeContext(null);
  };

  const handleTeeTimeResponse = async (
    message: Message,
    action: 'accepted' | 'declined' | 'countered',
    counterValues?: { courseId?: number; courseName: string; date: string; note?: string }
  ) => {
    if (!message.teeTimeProposal) return;

    const resolveCourseId = (courseName?: string, proposedId?: number) => {
      if (proposedId) return proposedId;
      if (!courseName) return undefined;
      const found = courses.find(
        (c) => c.name.toLowerCase().trim() === courseName.toLowerCase().trim()
      );
      return found?.id;
    };

    const maybeCreateTeeTime = async () => {
      if (action !== 'accepted' || !message.teeTimeProposal) return;

      const courseId = resolveCourseId(
        message.teeTimeProposal.courseName,
        message.teeTimeProposal.courseId
      );

      // if we can't resolve date, skip gracefully
      if (!message.teeTimeProposal.date) return;

      // Get the proposer's profile info to store with the tee time
      // This allows us to display their info even though mock profile IDs
      // don't map to real database users
      const proposerId = message.teeTimeProposal.proposedBy;
      const proposerProfile = profiles[proposerId];
      
      const invitedParticipants = proposerProfile ? [{
        id: proposerProfile.id,
        name: proposerProfile.fullName || proposerProfile.name,
        photo: proposerProfile.profilePicture || proposerProfile.photos?.[0],
        handicap: proposerProfile.handicap,
        skillLevel: proposerProfile.skillLevel,
      }] : [];

      try {
        await apiRequest('POST', '/api/tee-times', {
          courseId: courseId ?? courses[0]?.id,
          date: message.teeTimeProposal.date,
          participants: [], // No real database participants for mock matches
          invitedParticipants, // Store display info for the proposer
          status: 'confirmed',
        });
        queryClient.invalidateQueries({ queryKey: ['/api/tee-times'] });
        toast({
          title: 'Tee time added',
          description: 'Your accepted tee time is now in Upcoming Tee Times.',
        });
      } catch (err: any) {
        toast({
          title: 'Could not add tee time',
          description: err?.message || 'Please try again.',
          variant: 'destructive',
        });
      }
    };

    await chatStore.respondToTeeTime(message.matchId, message.teeTimeProposal.id, action, counterValues);
    if (action === 'countered') {
      setTeeTimeContext(null);
    }
    if (action === 'accepted') {
      await maybeCreateTeeTime();
    }
  };
  
  // View for the matches grid
  const renderMatchesGrid = (onProfileClick?: (profile: PublicProfile) => void) => (
    <MatchGrid
      matches={matches}
      profiles={profiles}
      messagesByMatch={messagesByMatch}
      isLoading={matchesLoading}
      onOpenChat={handleOpenChat}
      onTeeTime={handleTeeTime}
      onProfileClick={onProfileClick}
      currentUserId={currentUserId}
    />
  );

  const renderMessageBubble = (message: Message, matchProfile?: PublicProfile | null) => {
    console.log('Rendering message:', message.id, message.friendRequest ? 'FRIEND REQUEST' : 'REGULAR', message.body, 'senderId:', message.senderId);

    // Handle system messages (status updates)
    if (message.senderId === 'system') {
      console.log('Rendering system message:', message.body);
      return (
        <div className="w-full flex justify-center mb-4">
          <div className="bg-gray-100 text-gray-600 text-sm px-3 py-2 rounded-full max-w-xs text-center">
            {message.body}
          </div>
        </div>
      );
    }

    if (message.friendRequest) {
      console.log('Rendering friend request message:', message.friendRequest);
      const isFromCurrentUser = message.senderId === chatStore.currentUserId;
      const isPending = message.friendRequest.status === 'pending';
      const isAccepted = message.friendRequest.status === 'accepted';
      const isDeclined = message.friendRequest.status === 'declined';

      return (
        <div className="w-full max-w-[90%] bg-blue-50 border border-blue-200 rounded-lg p-3 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-semibold text-blue-900">
              Friend Request
            </div>
            <span
              className={`text-xs px-2 py-1 rounded-full font-medium ${
                isAccepted
                  ? 'bg-green-100 text-green-700'
                  : isDeclined
                  ? 'bg-red-100 text-red-700'
                  : 'bg-blue-100 text-blue-700'
              }`}
            >
              {isAccepted ? '✓ Accepted' : isDeclined ? '✗ Declined' : '⏳ Pending'}
            </span>
          </div>
          <div className="text-sm text-blue-800 mb-3">
            {message.body}
          </div>
          {isPending && !isFromCurrentUser && (
            <div className="flex gap-2 flex-wrap">
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => handleFriendRequestResponse(message, 'accepted')}
              >
                Yes, Add Friend
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => handleFriendRequestResponse(message, 'declined')}
              >
                No Thanks
              </Button>
            </div>
          )}
          {isPending && isFromCurrentUser && (
            <div className="text-xs text-blue-600 italic bg-blue-100 px-2 py-1 rounded">
              ⏳ Friend request sent - waiting for {matchProfile?.name || 'their'} response...
            </div>
          )}
          {isPending && !isFromCurrentUser && (
            <div className="text-xs text-blue-600 italic bg-blue-100 px-2 py-1 rounded">
              ⏳ {message.friendRequest?.requesterName} sent you a friend request
            </div>
          )}
          {isAccepted && (
            <div className="text-xs text-green-600 italic bg-green-100 px-2 py-1 rounded">
              ✓ Friend request accepted! You are now friends.
            </div>
          )}
          {isDeclined && (
            <div className="text-xs text-red-600 italic bg-red-100 px-2 py-1 rounded">
              ✗ Friend request declined.
            </div>
          )}
        </div>
      );
    }

    if (!message.teeTimeProposal) {
      console.log('Rendering regular message:', message.id, 'from:', message.senderId, 'body:', message.body.substring(0, 30));
      return (
        <div
          className={`${
            message.senderId === chatStore.currentUserId
              ? 'bg-primary text-white rounded-lg rounded-tr-none'
              : 'bg-gray-100 text-gray-700 rounded-lg rounded-tl-none'
          } p-3 max-w-[80%]`}
        >
          <p>{message.body}</p>
        </div>
      );
    }

    const isSender = message.teeTimeProposal.proposedBy === currentUserId;
    const isPending = message.teeTimeProposal.status === 'pending';
    const isCountered = message.teeTimeProposal.status === 'countered';

    return (
      <div className="w-full max-w-[90%] bg-white border border-gray-200 rounded-lg p-3 shadow-sm">
        <div className="flex items-center justify-between mb-1">
          <div className="text-sm font-semibold text-gray-900">
            Tee Time Proposal
          </div>
          <span
            className={`text-xs px-2 py-1 rounded-full ${
              message.teeTimeProposal.status === 'accepted'
                ? 'bg-green-100 text-green-700'
                : message.teeTimeProposal.status === 'declined'
                ? 'bg-red-100 text-red-700'
                : message.teeTimeProposal.status === 'countered'
                ? 'bg-yellow-100 text-yellow-700'
                : 'bg-blue-100 text-blue-700'
            }`}
          >
            {message.teeTimeProposal.status === 'pending' && 'Pending'}
            {message.teeTimeProposal.status === 'accepted' && 'Accepted'}
            {message.teeTimeProposal.status === 'declined' && 'Declined'}
            {message.teeTimeProposal.status === 'countered' && 'Countered'}
          </span>
        </div>
        <div className="text-sm text-gray-700">
          <div className="font-medium">{message.teeTimeProposal.courseName}</div>
          <div className="text-gray-600">{formatDateTime(message.teeTimeProposal.date)}</div>
          {message.teeTimeProposal.note && (
            <div className="mt-2 text-gray-600 italic">“{message.teeTimeProposal.note}”</div>
          )}
          <div className="mt-2 text-xs text-gray-500">
            Proposed by {isSender ? 'you' : 'your match'}
          </div>
          {isCountered && (
            <div className="mt-1 text-xs text-gray-500">
              Waiting on new proposal response
            </div>
          )}
        </div>
        {isPending && !isSender && (
          <div className="mt-3 flex gap-2 flex-wrap">
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => handleTeeTimeResponse(message, 'accepted')}
            >
              Accept
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setTeeTimeContext({
                  mode: 'counter',
                  matchId: message.matchId,
                  originalProposal: message,
                })
              }
            >
              Propose Another
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => handleTeeTimeResponse(message, 'declined')}
            >
              Decline
            </Button>
          </div>
        )}
      </div>
    );
  };

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages]);

  // View for active chat
  const renderChat = () => {
    if (!activeChat) return null;

    // Get profile for the other user in the chat
    const otherUserId = activeChat.userA === chatStore.currentUserId ? activeChat.userB : activeChat.userA;
    const matchProfile = profiles[otherUserId] || null;

    return (
      <div className="absolute inset-0 bg-white z-40 flex flex-col">
        {/* Chat Header */}
        <div className="border-b border-gray-200 p-4 flex items-center">
          <button
            onClick={() => setActiveChat(null)}
            className="mr-3 text-gray-700"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center">
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (matchProfile) {
                  handleProfileClick(matchProfile);
                }
              }}
              className="flex-shrink-0 mr-3 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-full"
              aria-label={`View ${matchProfile?.name || 'User'}'s profile`}
            >
              <div className="w-10 h-10 rounded-full overflow-hidden">
                <img
                  src={matchProfile?.profilePicture || `https://ui-avatars.com/api/?name=${matchProfile?.name || 'User'}`}
                  alt="Chat with"
                  className="w-full h-full object-cover hover:opacity-80 transition-opacity"
                />
              </div>
            </button>
            <div>
              <h3 className="font-medium">{matchProfile?.name || 'Unknown User'}</h3>
              <p className="text-xs text-gray-500">Online now</p>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <button
              className="text-primary hover:text-primary/80 transition-colors"
              onClick={() => handleAddFriendClick(matchProfile!)}
              title="Add as friend"
            >
              <UserPlus className="h-5 w-5" />
            </button>
            <button className="text-primary hover:text-primary/80 transition-colors" onClick={() => setTeeTimeContext({ mode: 'new', matchId: activeChat.id })}>
              <Calendar className="h-5 w-5" />
            </button>
            <button
              className="text-xs text-primary underline hover:text-primary/80 transition-colors mr-3"
              onClick={handleSimulateIncomingFriendRequest}
            >
              Simulate Friend
            </button>
            <button
              className="text-xs text-primary underline hover:text-primary/80 transition-colors"
              onClick={handleSimulateIncomingProposal}
            >
              Simulate Tee
            </button>
          </div>
        </div>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-4 pb-28">
          <div className="text-center mb-6">
            <span className="inline-block bg-gray-100 text-gray-500 text-xs px-3 py-1 rounded-full">Today</span>
          </div>

          {messagesLoading ? (
            <div className="flex justify-center py-4">
              <div className="animate-spin w-6 h-6 border-4 border-primary border-t-transparent rounded-full"></div>
            </div>
          ) : messages.length > 0 ? (
            messages.map((message) => (
              <div
                key={`${message.id}-${message.friendRequest?.status || 'no-status'}`}
                className={`flex ${message.senderId === chatStore.currentUserId ? 'justify-end' : 'justify-start'} mb-4`}
              >
                {renderMessageBubble(message, matchProfile)}
              </div>
            ))
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500">No messages yet. Say hello!</p>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Chat Input */}
        <div className="border-t border-gray-200 bg-white p-3 sticky bottom-0">
          <div className="flex items-center">
            <Input
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="flex-1 py-2 px-4 bg-gray-100 rounded-full focus:outline-none"
              placeholder="Type a message..."
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
            />
            <button
              onClick={handleSendMessage}
              disabled={!messageText.trim()}
              className={`ml-3 ${
                !messageText.trim()
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-primary cursor-pointer'
              }`}
            >
              <Send className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    );
  };
  
  return (
    <div className="min-h-screen bg-gray-50">
      <AppHeader title="Matches" onNotificationsClick={handleNotificationsClick} />

      <div className="pt-16">
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'messages' | 'friends')} className="w-full">
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2 mb-4 px-4">
            <TabsTrigger value="messages" className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4" />
              Messages
            </TabsTrigger>
            <TabsTrigger value="friends" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Friends
            </TabsTrigger>
          </TabsList>

          <TabsContent value="messages" className="pb-20">
            {renderMatchesGrid(handleProfileClick)}
          </TabsContent>

          <TabsContent value="friends" className="pb-20">
            {friends.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                  <Users className="h-8 w-8 text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-700 mb-1">No friends yet</h3>
                <p className="text-gray-500 mb-6 max-w-sm">Add people you've matched with as friends by clicking the friend icon in your chats!</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-w-lg mx-auto mt-6">
                {friends.map((friend) => {
                  const profilePhoto = friend.photos?.[0] || friend.profilePicture;
                  return (
                    <div
                      key={friend.id}
                      className="bg-white rounded-lg shadow-sm border border-gray-100 cursor-pointer hover:shadow-md transition-shadow duration-200 mb-2 mx-4"
                      onClick={() => handleProfileClick(friend)}
                    >
                      <div className="flex items-center p-3">
                        <div className="flex-shrink-0 mr-3">
                          <img
                            src={profilePhoto || `https://ui-avatars.com/api/?name=${friend.name}&background=random`}
                            alt={`${friend.name}'s photo`}
                            className="w-12 h-12 rounded-full object-cover"
                            loading="lazy"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <div className="min-w-0 flex-1">
                              <h3 className="text-base font-medium text-gray-900 truncate">
                                {friend.fullName || friend.name}
                                {friend.age && <span className="text-gray-500">, {friend.age}</span>}
                              </h3>
                            </div>
                          </div>
                          <p className="text-sm text-gray-600 mt-1 truncate">
                            {friend.bio || 'Friend'}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Show chat interface if a chat is active */}
      {activeChat && renderChat()}

      <TeeTimeProposalSheet
        isOpen={!!teeTimeContext}
        onClose={() => setTeeTimeContext(null)}
        onSubmit={(values) => handleSubmitTeeTime(values)}
        courses={courses}
        initialCourseName={teeTimeContext?.originalProposal?.teeTimeProposal?.courseName}
        initialDate={teeTimeContext?.originalProposal?.teeTimeProposal?.date}
        title={teeTimeContext?.mode === 'counter' ? 'Propose Another Tee Time' : 'Propose a Tee Time'}
        ctaLabel={teeTimeContext?.mode === 'counter' ? 'Send Counter' : 'Send Proposal'}
      />

      {/* Profile detail sheet */}
      <ProfileDetailSheet
        profile={selectedProfile}
        isOpen={showProfileDetail}
        onClose={() => setShowProfileDetail(false)}
        isMatched={selectedProfile ? isProfileMatched({
          id: selectedProfile.id.toString(),
          name: selectedProfile.username || selectedProfile.fullName,
          fullName: selectedProfile.fullName,
          age: selectedProfile.age,
          bio: selectedProfile.bio,
          handicap: selectedProfile.handicap,
          skillLevel: selectedProfile.skillLevel,
          photos: selectedProfile.profilePhotos || [],
          profilePicture: selectedProfile.profilePicture,
          distanceMiles: selectedProfile.distanceMiles,
          occupation: selectedProfile.occupation,
          gender: selectedProfile.gender,
          clubMembership: selectedProfile.clubMembership,
          preferredCourses: selectedProfile.profile?.preferredCourses || [],
          availability: selectedProfile.profile?.availability || []
        }) : false}
        onStartChat={() => {
          if (selectedProfile) {
            const profile: PublicProfile = {
              id: selectedProfile.id.toString(),
              name: selectedProfile.username || selectedProfile.fullName,
              fullName: selectedProfile.fullName,
              age: selectedProfile.age,
              bio: selectedProfile.bio,
              handicap: selectedProfile.handicap,
              skillLevel: selectedProfile.skillLevel,
              photos: selectedProfile.profilePhotos || [],
              profilePicture: selectedProfile.profilePicture,
              distanceMiles: selectedProfile.distanceMiles,
              occupation: selectedProfile.occupation,
              gender: selectedProfile.gender,
              clubMembership: selectedProfile.clubMembership,
              preferredCourses: selectedProfile.profile?.preferredCourses || [],
              availability: selectedProfile.profile?.availability || []
            };

            // Find the match for this profile
            const match = matches.find(m =>
              (m.userA === currentUserId && m.userB === profile.id) ||
              (m.userB === currentUserId && m.userA === profile.id)
            );

            if (match) {
              handleOpenChat(match);
              setShowProfileDetail(false); // Close the profile sheet
            }
          }
        }}
        onInviteToTeeTime={() => {
          if (selectedProfile) {
            const profile: PublicProfile = {
              id: selectedProfile.id.toString(),
              name: selectedProfile.username || selectedProfile.fullName,
              fullName: selectedProfile.fullName,
              age: selectedProfile.age,
              bio: selectedProfile.bio,
              handicap: selectedProfile.handicap,
              skillLevel: selectedProfile.skillLevel,
              photos: selectedProfile.profilePhotos || [],
              profilePicture: selectedProfile.profilePicture,
              distanceMiles: selectedProfile.distanceMiles,
              occupation: selectedProfile.occupation,
              gender: selectedProfile.gender,
              clubMembership: selectedProfile.clubMembership,
              preferredCourses: selectedProfile.profile?.preferredCourses || [],
              availability: selectedProfile.profile?.availability || []
            };

            // Find the match for this profile
            const match = matches.find(m =>
              (m.userA === currentUserId && m.userB === profile.id) ||
              (m.userB === currentUserId && m.userA === profile.id)
            );

            if (match) {
              handleTeeTime(match);
              setShowProfileDetail(false); // Close the profile sheet
            }
          }
        }}
      />

      {/* Notification settings sheet */}
      <NotificationSettingsSheet
        isOpen={showNotificationSettings}
        onClose={() => setShowNotificationSettings(false)}
      />

      {/* Friend confirmation dialog */}
      <AlertDialog open={showFriendConfirm} onOpenChange={setShowFriendConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Add Friend</AlertDialogTitle>
            <AlertDialogDescription>
              Do you want to add {friendToAdd?.name} as a friend? They'll appear in your Friends list for easy access.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCancelAddFriend}>No</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmAddFriend}>Yes</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Only show bottom nav when not in chat mode */}
      {!activeChat && <BottomNav />}
    </div>
  );
}
