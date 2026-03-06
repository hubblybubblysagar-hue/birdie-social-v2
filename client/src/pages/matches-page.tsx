import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Send } from 'lucide-react';
import { AppHeader } from '@/components/ui/app-header';
import { BottomNav } from '@/components/ui/bottom-nav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

type MatchWithUser = {
  id: number;
  user1Id: number;
  user2Id: number;
  otherUser?: {
    id: number;
    fullName: string;
    username: string;
    profilePicture?: string | null;
  } | null;
};

type MessageRow = {
  id: number;
  senderId: number;
  content: string;
  sentAt: string;
};

export default function MatchesPage() {
  const [activeMatch, setActiveMatch] = useState<MatchWithUser | null>(null);
  const [messageText, setMessageText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const { data: matches = [], isLoading: matchesLoading } = useQuery<MatchWithUser[]>({
    queryKey: ["/api/matches"],
  });

  const { data: messages = [] } = useQuery<MessageRow[]>({
    queryKey: activeMatch ? [`/api/matches/${activeMatch.id}/messages`] : ["/api/matches/noop/messages"],
    enabled: !!activeMatch,
    refetchInterval: activeMatch ? 4000 : false,
  });

  const sendMessageMutation = useMutation({
    mutationFn: async () => {
      if (!activeMatch) return;
      await apiRequest("POST", `/api/matches/${activeMatch.id}/messages`, { content: messageText.trim() });
    },
    onSuccess: () => {
      setMessageText("");
      if (activeMatch) {
        queryClient.invalidateQueries({ queryKey: [`/api/matches/${activeMatch.id}/messages`] });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/matches"] });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  useEffect(() => {
    const client = supabase;
    if (!client || !activeMatch) return;
    const channel = client
      .channel(`match-${activeMatch.id}-messages`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `match_id=eq.${activeMatch.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: [`/api/matches/${activeMatch.id}/messages`] });
          queryClient.invalidateQueries({ queryKey: ["/api/matches"] });
        },
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [activeMatch]);

  if (activeMatch) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="pt-4 px-4 border-b border-gray-200 bg-white flex items-center">
          <button onClick={() => setActiveMatch(null)} className="mr-3 text-gray-700">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="font-semibold">{activeMatch.otherUser?.fullName || activeMatch.otherUser?.username || "Chat"}</div>
        </div>
        <div className="pb-28 p-4 space-y-3">
          {messages.map((message) => (
            <div key={message.id} className="bg-white rounded-lg border border-gray-200 p-3">
              <div className="text-sm text-gray-800">{message.content}</div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
        <div className="fixed bottom-0 left-0 right-0 border-t border-gray-200 bg-white p-3">
          <div className="flex items-center gap-2">
            <Input
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Type a message..."
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (messageText.trim()) sendMessageMutation.mutate();
                }
              }}
            />
            <Button disabled={!messageText.trim()} onClick={() => sendMessageMutation.mutate()}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <AppHeader title="Matches" />
      <div className="pt-20 pb-24 px-4">
        {matchesLoading ? (
          <div className="text-center text-gray-500">Loading matches...</div>
        ) : matches.length === 0 ? (
          <div className="text-center text-gray-500">No matches yet.</div>
        ) : (
          <div className="space-y-3">
            {matches.map((match) => (
              <button
                key={match.id}
                className="w-full text-left bg-white border border-gray-200 rounded-xl p-4 shadow-sm"
                onClick={() => setActiveMatch(match)}
              >
                <div className="font-semibold text-gray-900">
                  {match.otherUser?.fullName || match.otherUser?.username || "Match"}
                </div>
                <div className="text-sm text-gray-500">Open conversation</div>
              </button>
            ))}
          </div>
        )}
      </div>
      <BottomNav />
    </div>
  );
}
