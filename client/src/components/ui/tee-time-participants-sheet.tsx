import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TeeTimeWithCourse } from '@/types';
import { UserWithProfile } from '@/types';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Users, X } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

// Participant can be either a real user or an invited participant
interface Participant {
  id: number | string;
  fullName: string;
  profilePicture?: string | null;
  handicap?: number | null;
  skillLevel?: string | null;
  location?: string | null;
  isInvited?: boolean;
}

interface TeeTimeParticipantsSheetProps {
  teeTime: TeeTimeWithCourse;
  isOpen: boolean;
  onClose: () => void;
}

export function TeeTimeParticipantsSheet({ teeTime, isOpen, onClose }: TeeTimeParticipantsSheetProps) {
  // Fetch participants (includes both real users and invited participants)
  const { data: participants = [], isLoading } = useQuery<Participant[]>({
    queryKey: [`/api/tee-times/${teeTime.id}/participants`],
    enabled: isOpen && !!teeTime.id,
  });

  if (!isOpen) return null;

  const getSkillLevelColor = (skillLevel?: string) => {
    switch (skillLevel?.toLowerCase()) {
      case 'beginner':
        return 'bg-green-100 text-green-700';
      case 'intermediate':
        return 'bg-yellow-100 text-yellow-700';
      case 'advanced':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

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
              <span>{participants.length} players</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full ml-2"
            aria-label="Close participants"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Participants List */}
        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full"></div>
            </div>
          ) : participants.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
                <Users className="h-6 w-6" />
              </div>
              <p className="text-sm">No participants found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {participants.map((participant) => (
                <div key={participant.id} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={participant.profilePicture || undefined} alt={participant.fullName} />
                    <AvatarFallback className="bg-primary text-white">
                      {participant.fullName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium text-gray-900 truncate">
                        {participant.fullName}
                      </h4>
                      {participant.isInvited && (
                        <Badge className="text-xs bg-purple-100 text-purple-700">
                          Invited
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center space-x-2 mt-1">
                      {participant.handicap && (
                        <span className="text-sm text-gray-600">
                          {participant.handicap} handicap
                        </span>
                      )}
                      {participant.skillLevel && (
                        <Badge className={`text-xs ${getSkillLevelColor(participant.skillLevel)}`}>
                          {participant.skillLevel}
                        </Badge>
                      )}
                    </div>
                    {participant.location && (
                      <p className="text-xs text-gray-500 mt-1">
                        📍 {participant.location}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-4">
          <Button
            onClick={onClose}
            className="w-full"
            variant="outline"
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
