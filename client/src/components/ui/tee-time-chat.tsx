import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { TeeTimeMessageWithUser, TeeTimeWithCourse } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Send, X, Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface TeeTimeChatProps {
  teeTime: TeeTimeWithCourse;
  isOpen: boolean;
  onClose: () => void;
}

export function TeeTimeChat({ teeTime, isOpen, onClose }: TeeTimeChatProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [message, setMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch messages with manual refetch to reduce flicker
  const { data: messages = [], isLoading: messagesLoading, refetch } = useQuery<TeeTimeMessageWithUser[]>({
    queryKey: [`/api/tee-times/${teeTime.id}/messages`],
    enabled: isOpen && !!teeTime.id,
    refetchInterval: false, // manual control to avoid flicker
    queryFn: async (): Promise<TeeTimeMessageWithUser[]> => {
      const response = await fetch(`/api/tee-times/${teeTime.id}/messages`, {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error(`Failed to fetch messages: ${response.status}`);
      }
      return response.json();
    },
    placeholderData: (previousData) => previousData,
  });

  // Send message mutation with proper typing
  const sendMessageMutation = useMutation<TeeTimeMessageWithUser, Error, string>({
    mutationFn: async (content: string): Promise<TeeTimeMessageWithUser> => {
      console.log('=== SENDING MESSAGE ===');
      console.log('Content:', content);
      console.log('Tee Time ID:', teeTime.id);
      console.log('User ID:', user?.id);
      
      try {
        const res = await fetch(`/api/tee-times/${teeTime.id}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ content }),
        });
        
        console.log('Response status:', res.status);
        const responseText = await res.text();
        console.log('Response body:', responseText);
        
        if (!res.ok) {
          // Parse error response
          let errorMessage = `Server error: ${res.status}`;
          try {
            const errorData = JSON.parse(responseText);
            errorMessage = errorData.message || errorMessage;
            if (errorData.errors) {
              console.error('Validation errors:', errorData.errors);
            }
          } catch {
            errorMessage = responseText || errorMessage;
          }
          throw new Error(errorMessage);
        }
        
        const result = JSON.parse(responseText);
        console.log('Message created successfully:', result);
        return result;
      } catch (err) {
        console.error('Fetch error:', err);
        throw err;
      }
    },
    onSuccess: (newMessage) => {
      console.log('Message sent successfully:', newMessage);
      setMessage('');
      // Refetch to get the latest messages
      refetch();
    },
    onError: (error: Error) => {
      console.error('Send message error:', error);
      toast({
        title: "Failed to send message",
        description: error.message || "An unexpected error occurred",
        variant: "destructive",
      });
    }
  });

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = () => {
    const trimmedMessage = message.trim();
    if (!trimmedMessage) return;

    sendMessageMutation.mutate(trimmedMessage);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (!isOpen) return null;

  // Calculate participant count: creator + participants (excluding creator if accidentally included)
  const participants = teeTime.participants || [];
  const creatorId = teeTime.createdBy;
  // Filter out creator from participants array if they're accidentally included
  const uniqueParticipants = participants.filter(id => id !== creatorId);
  const participantCount = uniqueParticipants.length + 1; // +1 for creator

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="bg-white rounded-t-xl sm:rounded-xl w-full max-w-md h-[80vh] sm:h-[600px] flex flex-col shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex-1 min-w-0">
            <h3 className="font-montserrat font-bold text-lg truncate">
              {teeTime.course?.name}
            </h3>
            <div className="flex items-center text-sm text-gray-500 mt-1">
              <Users className="h-4 w-4 mr-1" />
              <span>{participantCount} players</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full ml-2"
            aria-label="Close chat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messagesLoading && messages.length === 0 ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full"></div>
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
                <Users className="h-6 w-6" />
              </div>
              <p className="text-sm">No messages yet</p>
              <p className="text-xs mt-1">Start the conversation!</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isCurrentUser = msg.senderId === user?.id;

              return (
                <div
                  key={msg.id}
                  className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                      isCurrentUser
                        ? 'bg-primary text-white rounded-br-md'
                        : 'bg-gray-100 text-gray-900 rounded-bl-md'
                    }`}
                  >
                    {!isCurrentUser && (
                      <div className="text-xs font-medium text-gray-600 mb-1">
                        {msg.sender?.fullName}
                      </div>
                    )}
                    <p className="text-sm whitespace-pre-wrap break-words">
                      {msg.content}
                    </p>
                    <div
                      className={`text-xs mt-1 ${
                        isCurrentUser ? 'text-primary-foreground/70' : 'text-gray-500'
                      }`}
                    >
                      {new Date(msg.sentAt ?? Date.now()).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="border-t border-gray-200 p-4">
          <div className="flex space-x-2">
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type a message..."
              className="flex-1"
              disabled={sendMessageMutation.isPending}
            />
            <Button
              onClick={handleSendMessage}
              disabled={!message.trim() || sendMessageMutation.isPending}
              size="sm"
              className="px-3"
              type="submit"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
