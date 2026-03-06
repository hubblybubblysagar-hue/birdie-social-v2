import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { AppHeader } from '@/components/ui/app-header';
import { BottomNav } from '@/components/ui/bottom-nav';
import { NotificationSettingsSheet } from '@/components/ui/notification-settings-sheet';
import { TeeTimeChat } from '@/components/ui/tee-time-chat';
import { TeeTimeParticipantsSheet } from '@/components/ui/tee-time-participants-sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { TeeTimeWithCourse } from '@/types';
import { Course } from '@shared/schema';
import { useAuth } from '@/hooks/use-auth';
import { useNotifications } from '@/hooks/use-notifications';
import { Calendar, X, Users, Plus, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useChatStore } from '@/stores/chatStore';

export default function TeeTimesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { notifyTeeTimeInvitation } = useNotifications();
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [teeDate, setTeeDate] = useState<string>('');
  const [teeTimeNote, setTeeTimeNote] = useState('');
  const [courseSearchQuery, setCourseSearchQuery] = useState('');
  const [friendSearchQuery, setFriendSearchQuery] = useState('');
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);
  const [chatTeeTime, setChatTeeTime] = useState<TeeTimeWithCourse | null>(null);
  const [participantsTeeTime, setParticipantsTeeTime] = useState<TeeTimeWithCourse | null>(null);
  const [activeSection, setActiveSection] = useState<'book' | 'invitations'>('book');

  // Use chat store to access friends
  const chatStore = useChatStore(user?.id?.toString() || 'current-user');
  const { friends } = chatStore;
  
  // Fetch tee times
  const { data: teeTimes = [], isLoading: teeTimesLoading } = useQuery<TeeTimeWithCourse[]>({
    queryKey: ['/api/tee-times'],
  });
  
  // Fetch courses
  const { data: courses = [], isLoading: coursesLoading } = useQuery<Course[]>({
    queryKey: ['/api/courses'],
  });

  const { data: invitationTeeTimes = [], isLoading: invitationsLoading } = useQuery<TeeTimeWithCourse[]>({
    queryKey: ['/api/tee-times/invitations'],
  });

  
  // Create tee time mutation
  const createTeeTimeMutation = useMutation({
    mutationFn: async (data: {
      courseId?: number;
      courseName?: string;
      date: string;
      participants: number[];
      invitedFriendIds?: string[];
      invitedParticipants?: Array<{
        id: string;
        name: string;
        photo?: string;
        handicap?: number;
        skillLevel?: string;
        status?: 'pending' | 'accepted' | 'declined';
      }>;
      note?: string;
    }) => {
      console.log('Sending tee time data:', data);
      const requestData: {
        courseId?: number;
        courseName?: string;
        date: string;
        participants: number[];
        invitedFriendIds?: string[];
        invitedParticipants?: Array<{
          id: string;
          name: string;
          photo?: string;
          handicap?: number;
          skillLevel?: string;
          status?: 'pending' | 'accepted' | 'declined';
        }>;
        status: string;
      } = {
        courseId: data.courseId,
        courseName: data.courseName,
        date: data.date,
        participants: data.participants,
        invitedFriendIds: data.invitedFriendIds,
        invitedParticipants: data.invitedParticipants,
        status: 'pending'
      };

      // Avoid sending null/empty values that fail server validation
      if (requestData.courseId == null) {
        delete requestData.courseId;
      }
      if (!requestData.courseName || requestData.courseName.trim().length === 0) {
        delete requestData.courseName;
      }

      console.log('Full request data:', requestData);
      const res = await apiRequest('POST', '/api/tee-times', requestData);
      const result = await res.json();
      
      // Return both the result and the original data for notification purposes
      return { teeTime: result, originalData: data };
    },
    onSuccess: ({ teeTime, originalData }) => {
      toast({
        title: "Tee time created!",
        description: "Your tee time has been scheduled.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/tee-times'] });
      queryClient.invalidateQueries({ queryKey: ['/api/tee-times/invitations'] });

      // Send push notifications to invited friends
      if (originalData.invitedFriendIds && originalData.invitedFriendIds.length > 0) {
        const inviterName = user?.fullName || user?.username || 'Someone';
        const courseName = originalData.courseName || teeTime.course?.name || 'a golf course';
        const formattedDate = new Date(originalData.date).toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });

        // Send notification for each invited friend (this will respect their preferences)
        originalData.invitedFriendIds.forEach((friendId) => {
          notifyTeeTimeInvitation(inviterName, courseName, formattedDate, teeTime.id);
        });
      }

      // If a note was provided, post it to the tee time chat as context for invitees.
      if (originalData.note && originalData.note.trim().length > 0) {
        apiRequest('POST', `/api/tee-times/${teeTime.id}/messages`, {
          content: originalData.note.trim(),
        }).then(() => {
          queryClient.invalidateQueries({ queryKey: [`/api/tee-times/${teeTime.id}/messages`] });
        }).catch((error: Error) => {
          toast({
            title: "Tee time created, but note wasn't sent",
            description: error.message,
            variant: "destructive",
          });
        });
      }

      // Reset form
      setSelectedCourseId(null);
      setTeeDate('');
      setTeeTimeNote('');
      setSelectedFriends([]);
      setFriendSearchQuery('');
    },
    onError: (error) => {
      toast({
        title: "Failed to create tee time",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const respondToInvitationMutation = useMutation({
    mutationFn: async ({
      teeTimeId,
      action,
    }: {
      teeTimeId: number;
      action: 'accepted' | 'declined';
    }) => {
      const res = await apiRequest('POST', `/api/tee-times/${teeTimeId}/invitations/respond`, {
        action,
      });
      return res.json();
    },
    onSuccess: (_data, variables) => {
      const message =
        variables.action === 'accepted'
          ? 'Tee time moved to Upcoming.'
          : 'Invitation declined.';
      toast({
        title: variables.action === 'accepted' ? 'Invitation accepted' : 'Invitation declined',
        description: message,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/tee-times'] });
      queryClient.invalidateQueries({ queryKey: ['/api/tee-times/invitations'] });
    },
    onError: (error: Error) => {
      toast({
        title: 'Could not update invitation',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
  
  // Handle tee time creation
  const handleCreateTeeTime = () => {
    console.log('handleCreateTeeTime called');
    console.log('selectedCourseId:', selectedCourseId, 'type:', typeof selectedCourseId);
    console.log('courseSearchQuery:', courseSearchQuery);
    console.log('courseSearchQuery.trim():', courseSearchQuery.trim());
    console.log('teeDate:', teeDate);

    const trimmedCourseName = courseSearchQuery.trim();
    const normalizedCourseId =
      typeof selectedCourseId === 'number'
        ? selectedCourseId
        : typeof selectedCourseId === 'string'
          ? parseInt(selectedCourseId, 10)
          : null;
    const hasValidCourseId = typeof normalizedCourseId === 'number' && !isNaN(normalizedCourseId) && normalizedCourseId > 0;
    const hasCourseName = trimmedCourseName.length > 0;

    if ((!hasValidCourseId && !hasCourseName) || !teeDate) {
      toast({
        title: "Missing information",
        description: "Please enter a course name and date",
        variant: "destructive",
      });
      return;
    }

    // Keep invitees out of participants until they explicitly accept.
    const participantIds = user?.id ? [user.id] : [];
    const invitedParticipants = selectedFriends
      .map((friendId) => friends.find((friend) => friend.id === friendId))
      .filter((friend): friend is (typeof friends)[number] => !!friend)
      .map((friend) => ({
        id: friend.id,
        name: friend.fullName || friend.name,
        photo: friend.profilePicture || friend.photos?.[0],
        handicap: friend.handicap,
        skillLevel: friend.skillLevel,
        status: 'pending' as const,
      }));

    // Build mutation data - only include courseId if it's a valid number
    // If no courseId, send courseName so the server can create a custom course
    const mutationData: {
      courseId?: number;
      courseName?: string;
      date: string;
      participants: number[];
      invitedFriendIds?: string[];
      invitedParticipants?: Array<{
        id: string;
        name: string;
        photo?: string;
        handicap?: number;
        skillLevel?: string;
        status?: 'pending' | 'accepted' | 'declined';
      }>;
      note?: string;
    } = {
      date: teeDate,
      participants: participantIds,
      invitedFriendIds: selectedFriends.length > 0 ? selectedFriends : undefined,
      invitedParticipants: invitedParticipants.length > 0 ? invitedParticipants : undefined,
      note: teeTimeNote.trim() ? teeTimeNote.trim() : undefined,
    };

    // Only set courseId if we have a valid selected course
    if (hasValidCourseId) {
      mutationData.courseId = normalizedCourseId as number;
    } else if (hasCourseName) {
      // If user typed an existing course name, use its id to avoid null courseId
      const resolvedId = resolveCourseIdFromName(trimmedCourseName);
      if (resolvedId) {
        mutationData.courseId = resolvedId;
      } else {
        mutationData.courseName = trimmedCourseName;
      }
    }

    console.log('Sending mutation data:', JSON.stringify(mutationData, null, 2));

    createTeeTimeMutation.mutate(mutationData);
  };
  

  const handleNotificationsClick = () => {
    setShowNotificationSettings(true);
  };

  const handleOpenChat = (teeTime: TeeTimeWithCourse) => {
    setChatTeeTime(teeTime);
  };

  const handleCloseChat = () => {
    setChatTeeTime(null);
  };

  const handleOpenParticipants = (teeTime: TeeTimeWithCourse) => {
    setParticipantsTeeTime(teeTime);
  };

  const handleCloseParticipants = () => {
    setParticipantsTeeTime(null);
  };

  const resolveCourseIdFromName = (name: string) => {
    const normalized = name.trim().toLowerCase();
    if (!normalized) return undefined;
    const match = courses.find(
      (course) => course.name.trim().toLowerCase() === normalized
    );
    return match?.id;
  };

  // Filter courses based on search query
  const filteredCourses = courses.filter(course =>
    course.name.toLowerCase().includes(courseSearchQuery.toLowerCase())
  );

  // Filter friends based on search query
  const filteredFriends = friends.filter(friend =>
    friend.name.toLowerCase().includes(friendSearchQuery.toLowerCase()) ||
    (friend.fullName && friend.fullName.toLowerCase().includes(friendSearchQuery.toLowerCase()))
  );

  // Handle adding/removing friends from selection
  const handleAddFriend = (friendId: string) => {
    if (!selectedFriends.includes(friendId)) {
      setSelectedFriends(prev => [...prev, friendId]);
    }
  };

  const handleRemoveFriend = (friendId: string) => {
    setSelectedFriends(prev => prev.filter(id => id !== friendId));
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <AppHeader title="Tee Times" onNotificationsClick={handleNotificationsClick} />
      
      <div className="pt-20 pb-20">
        <div className="p-4">
          <h2 className="text-2xl font-montserrat font-bold text-primary mb-4">Tee Times</h2>
          
          {/* Upcoming Tee Times */}
          <div className="mb-6">
            <Card className="mb-4">
              <CardContent className="pt-6">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-montserrat font-bold">Upcoming Tee Times</h3>
                  <Button variant="link" className="text-sm text-primary font-medium p-0">View All</Button>
                </div>
                
                {teeTimesLoading ? (
                  <div className="py-8 text-center">
                    <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                    <p className="text-gray-500">Loading your tee times...</p>
                  </div>
                ) : teeTimes.length > 0 ? (
                  teeTimes.map(teeTime => (
                    <div key={teeTime.id} className="bg-gray-100 rounded-lg p-3 mb-3">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="font-medium">{teeTime.course?.name}</h4>
                          <p className="text-sm text-gray-500">
                            {new Date(teeTime.date).toLocaleDateString('en-US', { 
                              weekday: 'long', 
                              month: 'short', 
                              day: 'numeric' 
                            })} • {new Date(teeTime.date).toLocaleTimeString('en-US', { 
                              hour: 'numeric', 
                              minute: '2-digit',
                              hour12: true 
                            })}
                          </p>
                        </div>
                        <span className="bg-green-100 text-green-600 text-xs px-2 py-1 rounded-full">
                          {teeTime.status === 'confirmed' ? 'Confirmed' : 'Pending'}
                        </span>
                      </div>
                      <div className="flex items-center mt-3">
                        <div className="flex -space-x-2 mr-3">
                          {/* Show invited participants (mock profiles with display info) */}
                          {teeTime.invitedParticipants && teeTime.invitedParticipants.slice(0, 2).map((invited) => (
                            <div key={invited.id} className="w-8 h-8 rounded-full border-2 border-white overflow-hidden">
                              {invited.photo ? (
                                <img src={invited.photo} alt={invited.name} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full bg-secondary text-white flex items-center justify-center text-xs font-medium">
                                  {invited.name.charAt(0).toUpperCase()}
                                </div>
                              )}
                            </div>
                          ))}
                          {/* Show real database participants */}
                          {teeTime.participants && teeTime.participants.slice(0, Math.max(0, 2 - (teeTime.invitedParticipants?.length || 0))).map((participantId) => (
                            <div key={participantId} className="w-8 h-8 rounded-full border-2 border-white overflow-hidden">
                              <div className="w-full h-full bg-secondary text-white flex items-center justify-center">
                                {participantId}
                              </div>
                            </div>
                          ))}
                          {/* Show overflow count */}
                          {((teeTime.invitedParticipants?.length || 0) + (teeTime.participants?.length || 0)) > 2 && (
                            <div className="w-8 h-8 rounded-full border-2 border-white bg-gray-100 flex items-center justify-center text-sm">
                              <span>+{(teeTime.invitedParticipants?.length || 0) + (teeTime.participants?.length || 0) - 2}</span>
                            </div>
                          )}
                        </div>
                        <div className="flex space-x-3">
                          <Button
                            variant="link"
                            className="text-primary text-sm p-0"
                            onClick={() => handleOpenChat(teeTime)}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clipRule="evenodd" />
                            </svg>
                            Chat
                          </Button>
                          <Button
                            variant="link"
                            className="text-primary text-sm p-0"
                            onClick={() => handleOpenParticipants(teeTime)}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z"/>
                            </svg>
                            Players
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
                      <Calendar className="h-8 w-8 text-gray-400" />
                    </div>
                    <h4 className="font-medium text-gray-700 mb-1">No Upcoming Tee Times</h4>
                    <p className="text-sm text-gray-500 mb-4">Book your first round or accept an invitation</p>
                    <Button variant="link" className="text-primary font-medium">Find Players</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
          
          {/* Book a New Tee Time */}
          <div className="mb-6">
            <div className="flex gap-2 mb-3">
              <Button
                type="button"
                variant={activeSection === 'book' ? 'default' : 'outline'}
                onClick={() => setActiveSection('book')}
              >
                Book a New Tee Time
              </Button>
              <Button
                type="button"
                variant={activeSection === 'invitations' ? 'default' : 'outline'}
                onClick={() => setActiveSection('invitations')}
              >
                Invitations
              </Button>
            </div>

            {activeSection === 'book' ? (
              <Card>
              <CardContent className="pt-6">
                <div className="mb-4">
                  <label className="block text-gray-700 text-sm font-medium mb-2">Course Name</label>
                  <div className="relative">
                    <Input
                      value={courseSearchQuery}
                      onChange={(e) => {
                        setCourseSearchQuery(e.target.value);
                        // Clear selected course ID when user types
                        if (selectedCourseId !== null) {
                          setSelectedCourseId(null);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          // Move focus to the date field to continue form filling
                          const dateInput = document.querySelector('input[type="datetime-local"]') as HTMLInputElement;
                          if (dateInput) {
                            dateInput.focus();
                          }
                        }
                      }}
                      className="w-full p-3 pr-10 border border-gray-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="Enter course name or search existing courses"
                    />
                    <span className="absolute right-3 top-3 text-gray-500">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                      </svg>
                    </span>
                  </div>

                  {courseSearchQuery && (
                    <div className="mt-2 border rounded-lg max-h-40 overflow-y-auto">
                      {filteredCourses.length > 0 ? (
                        <>
                          <div className="p-2 text-xs text-gray-500 bg-gray-50 border-b">
                            Select from existing courses or keep typing for custom:
                          </div>
                          {filteredCourses.map(course => (
                            <div
                              key={course.id}
                              className="p-2 hover:bg-gray-100 cursor-pointer"
                              onClick={() => {
                                setSelectedCourseId(course.id);
                                setCourseSearchQuery(course.name);
                              }}
                            >
                              {course.name}
                            </div>
                          ))}
                          <div className="p-2 text-xs text-gray-500 border-t bg-gray-50">
                            Or continue typing to create a custom course
                          </div>
                        </>
                      ) : (
                        <div className="p-2 text-green-700 text-sm bg-green-50">
                          ✓ Custom course: "{courseSearchQuery.trim()}" will be created
                        </div>
                      )}
                    </div>
                  )}
                </div>
                
                <div className="mb-4">
                  <label className="block text-gray-700 text-sm font-medium mb-2">Date</label>
                  <Input
                    type="datetime-local"
                    value={teeDate}
                    onChange={(e) => setTeeDate(e.target.value)}
                    className="w-full p-3 border border-gray-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary bg-white"
                  />
                </div>
                
                <div className="mb-6">
                  <label className="block text-gray-700 text-sm font-medium mb-2">Notes (optional)</label>
                  <textarea
                    value={teeTimeNote}
                    onChange={(e) => setTeeTimeNote(e.target.value)}
                    className="w-full border border-gray-300 rounded-md p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    rows={3}
                    placeholder="Add a link or quick message for your invitees"
                  />
                </div>

                <div className="mb-6">
                  <label className="block text-gray-700 text-sm font-medium mb-2">Invite Friends to Play</label>

                  {/* Friend Search */}
                  <div className="relative mb-3">
                    <Input
                      value={friendSearchQuery}
                      onChange={(e) => setFriendSearchQuery(e.target.value)}
                      className="w-full p-3 pr-10 border border-gray-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="Search your friends..."
                    />
                    <Search className="absolute right-3 top-3 h-4 w-4 text-gray-500" />
                  </div>

                  {/* Selected Friends */}
                  {selectedFriends.length > 0 && (
                    <div className="mb-3">
                      <h5 className="text-sm font-medium text-gray-700 mb-2">Selected ({selectedFriends.length})</h5>
                      <div className="space-y-2">
                        {selectedFriends.map(friendId => {
                          const friend = friends.find(f => f.id === friendId);
                          if (!friend) return null;

                          return (
                            <div key={friendId} className="flex items-center bg-blue-50 p-3 rounded-lg">
                              <div className="w-10 h-10 rounded-full overflow-hidden mr-3">
                                <img
                                  src={friend.profilePicture || friend.photos?.[0] || `https://ui-avatars.com/api/?name=${friend.name}&background=random`}
                                  alt={friend.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="flex-1">
                                <h4 className="font-medium">{friend.fullName || friend.name}</h4>
                                <p className="text-xs text-gray-500">
                                  {friend.handicap ? `${friend.handicap} Handicap` : 'No handicap'} • {friend.skillLevel || 'Beginner'}
                                </p>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveFriend(friendId)}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Friend List */}
                  {friends.length === 0 ? (
                    <div className="text-center py-6 text-gray-500">
                      <Users className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm">No friends yet. Start chatting with matches to add friends!</p>
                    </div>
                  ) : (
                    <div className="max-h-40 overflow-y-auto border rounded-lg">
                      {filteredFriends.length === 0 ? (
                        <div className="text-center py-4 text-gray-500">
                          <p className="text-sm">No friends match your search.</p>
                        </div>
                      ) : (
                        filteredFriends.map(friend => {
                          const isSelected = selectedFriends.includes(friend.id);

                          return (
                            <div
                              key={friend.id}
                              className={`flex items-center p-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0 ${
                                isSelected ? 'bg-blue-50' : ''
                              }`}
                              onClick={() => isSelected ? handleRemoveFriend(friend.id) : handleAddFriend(friend.id)}
                            >
                              <div className="w-10 h-10 rounded-full overflow-hidden mr-3">
                                <img
                                  src={friend.profilePicture || friend.photos?.[0] || `https://ui-avatars.com/api/?name=${friend.name}&background=random`}
                                  alt={friend.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="flex-1">
                                <h4 className="font-medium">{friend.fullName || friend.name}</h4>
                                <p className="text-xs text-gray-500">
                                  {friend.handicap ? `${friend.handicap} Handicap` : 'No handicap'} • {friend.skillLevel || 'Beginner'}
                                </p>
                              </div>
                              <div className="flex items-center">
                                {isSelected ? (
                                  <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                  </div>
                                ) : (
                                  <Plus className="w-5 h-5 text-primary" />
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
                
                <Button
                  onClick={handleCreateTeeTime}
                  disabled={createTeeTimeMutation.isPending || (!selectedCourseId && !courseSearchQuery.trim()) || !teeDate}
                  className="w-full py-3 bg-primary text-white rounded-full font-medium shadow-md hover:bg-opacity-90 transition"
                >
                  {createTeeTimeMutation.isPending ? "Scheduling..." : "Schedule Tee Time"}
                </Button>
              </CardContent>
            </Card>
            ) : (
              <Card>
                <CardContent className="pt-6">
                  <h3 className="font-montserrat font-bold mb-3">Invitations</h3>
                  {invitationsLoading ? (
                    <div className="py-8 text-center">
                      <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                      <p className="text-gray-500">Loading invitations...</p>
                    </div>
                  ) : invitationTeeTimes.length === 0 ? (
                    <div className="text-center py-8">
                      <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
                        <Calendar className="h-8 w-8 text-gray-400" />
                      </div>
                      <h4 className="font-medium text-gray-700 mb-1">No Pending Invitations</h4>
                      <p className="text-sm text-gray-500">Invitations from messages and tee time booking will show up here.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {invitationTeeTimes.map((teeTime) => (
                        <div key={teeTime.id} className="bg-gray-100 rounded-lg p-3">
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <h4 className="font-medium">{teeTime.course?.name}</h4>
                              <p className="text-sm text-gray-500">
                                {new Date(teeTime.date).toLocaleDateString('en-US', {
                                  weekday: 'long',
                                  month: 'short',
                                  day: 'numeric',
                                })}{' '}
                                •{' '}
                                {new Date(teeTime.date).toLocaleTimeString('en-US', {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                  hour12: true,
                                })}
                              </p>
                            </div>
                            <span className="bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded-full">
                              Pending
                            </span>
                          </div>
                          <div className="flex gap-2 mt-3">
                            <Button
                              size="sm"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white"
                              disabled={respondToInvitationMutation.isPending}
                              onClick={() =>
                                respondToInvitationMutation.mutate({
                                  teeTimeId: teeTime.id,
                                  action: 'accepted',
                                })
                              }
                            >
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-red-600 border-red-200 hover:bg-red-50"
                              disabled={respondToInvitationMutation.isPending}
                              onClick={() =>
                                respondToInvitationMutation.mutate({
                                  teeTimeId: teeTime.id,
                                  action: 'declined',
                                })
                              }
                            >
                              Decline
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Notification settings sheet */}
      <NotificationSettingsSheet
        isOpen={showNotificationSettings}
        onClose={() => setShowNotificationSettings(false)}
      />

      {/* Tee time chat */}
      {chatTeeTime && (
        <TeeTimeChat
          teeTime={chatTeeTime}
          isOpen={!!chatTeeTime}
          onClose={handleCloseChat}
        />
      )}

      {/* Tee time participants */}
      {participantsTeeTime && (
        <TeeTimeParticipantsSheet
          teeTime={participantsTeeTime}
          isOpen={!!participantsTeeTime}
          onClose={handleCloseParticipants}
        />
      )}

      <BottomNav />
    </div>
  );
}
