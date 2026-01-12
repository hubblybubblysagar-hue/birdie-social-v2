import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppHeader } from '@/components/ui/app-header';
import { BottomNav } from '@/components/ui/bottom-nav';
import { MatchGrid } from '@/components/ui/match-grid';
import { NotificationSettingsSheet } from '@/components/ui/notification-settings-sheet';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useChatStore } from '@/stores/chatStore';
import { Match, Message, PublicProfile } from '@/types/chat';
import { ArrowLeft, Calendar, Send } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { getMockProfiles } from '@/mocks/chat.mock';
import { TeeTimeProposalSheet } from '@/components/ui/tee-time-proposal-sheet';
import { Course } from '@shared/schema';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';

export default function MatchesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeChat, setActiveChat] = useState<Match | null>(null);
  const [messageText, setMessageText] = useState('');
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);

  // Use chat store for mock data
  const chatStore = useChatStore(user?.id?.toString() || 'current-user');
  const { matches, messagesByMatch, isLoading: matchesLoading } = chatStore;
  const currentUserId = chatStore.currentUserId;
  const { data: courses = [] } = useQuery<Course[]>({ queryKey: ['/api/courses'] });

  type TeeTimeContext = {
    mode: 'new' | 'counter';
    matchId: string;
    originalProposal?: Message;
  };

  const [teeTimeContext, setTeeTimeContext] = useState<TeeTimeContext | null>(null);

  // Get messages for active chat
  const messages = activeChat ? messagesByMatch[activeChat.id] || [] : [];
  const messagesLoading = false; // Mock data loads instantly

  // Prepare profiles data from the mock profile catalog so we render real names/photos
  const profiles: Record<string, PublicProfile> = useMemo(() => {
    const catalog = getMockProfiles();
    return catalog.reduce<Record<string, PublicProfile>>((acc, profile) => {
      acc[profile.id] = profile;
      return acc;
    }, {});
  }, []);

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

  const handleNotificationsClick = () => {
    setShowNotificationSettings(true);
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

    const match = matches.find((m) => m.id === message.matchId);
    const otherUserId = match
      ? match.userA === currentUserId ? match.userB : match.userA
      : undefined;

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

      // Only include otherUserId in participants array - currentUserId is the creator
      const participants = [otherUserId]
        .map((id) => parseInt(id || '', 10))
        .filter((id) => !Number.isNaN(id));

      // if we can't resolve ids or course, skip gracefully
      if (!message.teeTimeProposal.date) return;

      try {
        await apiRequest('POST', '/api/tee-times', {
          courseId: courseId ?? courses[0]?.id,
          date: message.teeTimeProposal.date,
          participants,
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
  const renderMatchesGrid = () => (
    <MatchGrid
      matches={matches}
      profiles={profiles}
      messagesByMatch={messagesByMatch}
      isLoading={matchesLoading}
      onOpenChat={handleOpenChat}
      onTeeTime={handleTeeTime}
      currentUserId={currentUserId}
    />
  );
  
  const renderMessageBubble = (message: Message) => {
    if (!message.teeTimeProposal) {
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
            <div className="w-10 h-10 rounded-full overflow-hidden mr-3">
              <img
                src={matchProfile?.profilePicture || `https://ui-avatars.com/api/?name=${matchProfile?.name || 'User'}`}
                alt="Chat with"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h3 className="font-medium">{matchProfile?.name || 'Unknown User'}</h3>
              <p className="text-xs text-gray-500">Online now</p>
            </div>
          </div>
          <div className="ml-auto">
            <button className="text-primary" onClick={() => setTeeTimeContext({ mode: 'new', matchId: activeChat.id })}>
              <Calendar className="h-5 w-5" />
            </button>
            <button
              className="ml-3 text-xs text-primary underline"
              onClick={handleSimulateIncomingProposal}
            >
              Simulate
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
                key={message.id}
                className={`flex ${message.senderId === chatStore.currentUserId ? 'justify-end' : 'justify-start'} mb-4`}
              >
                {renderMessageBubble(message)}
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

      <div className="pt-16 pb-20">
        {renderMatchesGrid()}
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

      {/* Notification settings sheet */}
      <NotificationSettingsSheet
        isOpen={showNotificationSettings}
        onClose={() => setShowNotificationSettings(false)}
      />

      {/* Only show bottom nav when not in chat mode */}
      {!activeChat && <BottomNav />}
    </div>
  );
}
