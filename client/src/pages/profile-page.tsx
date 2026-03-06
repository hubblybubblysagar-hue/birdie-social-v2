import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { AppHeader } from '@/components/ui/app-header';
import { BottomNav } from '@/components/ui/bottom-nav';
import { NotificationSettingsSheet } from '@/components/ui/notification-settings-sheet';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { PostWithUserAndCourse } from '@/types';
import { Profile } from '@shared/schema';
import { useAuth } from '@/hooks/use-auth';
import { usePremium } from '@/hooks/use-premium';
import { Settings, Crown } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function ProfilePage() {
  const { user, logoutMutation } = useAuth();
  const { isPremium, premium } = usePremium();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);
  
  // Fetch user profile
  const { data: profile } = useQuery<Profile>({
    queryKey: ['/api/profile'],
    enabled: !!user,
  });
  
  // Fetch user posts (for KPI calculations)
  const { data: posts = [] } = useQuery<PostWithUserAndCourse[]>({
    queryKey: [`/api/users/${user?.id}/posts`],
    enabled: !!user,
  });
  
  // Handle logout
  const handleLogout = () => {
    logoutMutation.mutate();
  };
  
  // Calculate stats from posts (feed data)
  const stats = {
    rounds: posts.length, // Total number of posts = rounds played
    courses: [...new Set(posts.filter(post => post.courseId).map(post => post.courseId))].length, // Unique courses tagged
  };
  
  // Favorite courses (derived from posts)
  const courseCounts = posts
    .filter(post => post.courseId && post.course)
    .reduce((acc, post) => {
      const courseId = post.courseId!;
      if (!acc[courseId]) {
        acc[courseId] = {
          course: post.course!,
          count: 0,
          bestScore: post.score || Infinity,
        };
      }
      acc[courseId].count += 1;
      if (post.score && post.score < acc[courseId].bestScore) {
        acc[courseId].bestScore = post.score;
      }
      return acc;
    }, {} as Record<number, { course: NonNullable<PostWithUserAndCourse['course']>, count: number, bestScore: number }>);
  
  // Get single favorite course (most frequently tagged)
  const favoriteCourse = (Object.values(courseCounts) as Array<{
    course: NonNullable<PostWithUserAndCourse['course']>;
    count: number;
    bestScore: number;
  }>)
    .sort((a, b) => b.count - a.count)[0] || null;
  
  // Most recent round (latest post with course and score)
  const recentRoundPost = posts
    .filter(post => post.courseId && post.course && post.score)
    .sort((a, b) => new Date(b.createdAt ?? Date.now()).getTime() - new Date(a.createdAt ?? Date.now()).getTime())[0];
  
  const recentRound = recentRoundPost ? {
    courseName: recentRoundPost.course!.name,
    score: recentRoundPost.score!,
    date: recentRoundPost.playedDate || recentRoundPost.createdAt,
  } : null;
  
  // Calculate golf stats from posts (feed data)
  const currentYear = new Date().getFullYear();
  const postsWithScores = posts.filter(post => post.score);
  
  const golfStats = {
    avgScore: postsWithScores.length > 0 
      ? postsWithScores.reduce((sum, post) => sum + (post.score || 0), 0) / postsWithScores.length
      : null, // null indicates no data
    bestRound: postsWithScores.length > 0
      ? Math.min(...postsWithScores.map(post => post.score!))
      : null, // null indicates no data
    roundsThisYear: posts.filter(post =>
      post.createdAt && new Date(post.createdAt).getFullYear() === currentYear
    ).length,
  };

  const handleNotificationsClick = () => {
    setShowNotificationSettings(true);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <AppHeader title="Profile" onNotificationsClick={handleNotificationsClick} />
      
      <div className="pt-20 pb-20">
        <div className="relative mb-4">
          <div className="h-36 bg-gradient-to-r from-primary to-secondary"></div>
          <div className="absolute top-24 left-0 right-0 flex justify-center">
            <div className="w-24 h-24 rounded-full border-4 border-white bg-white overflow-hidden">
              <img 
                src={user?.profilePicture || `https://ui-avatars.com/api/?name=${user?.fullName || 'User'}&background=random`} 
                alt={user?.fullName || 'Profile'} 
                className="w-full h-full object-cover" 
              />
            </div>
          </div>
          <div className="absolute top-2 right-2">
            <button className="bg-white bg-opacity-80 rounded-full w-10 h-10 flex items-center justify-center text-gray-700">
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </div>
        
        <div className="text-center mt-16 px-4 mb-6">
          <h2 className="text-xl font-montserrat font-bold">{user?.fullName}</h2>
          <p className="text-gray-500 text-sm">
            {user?.handicap ? `${user.handicap} Handicap` : ''} 
            {user?.handicap && user?.skillLevel ? ' • ' : ''}
            {user?.skillLevel || ''}
          </p>
          <div className="flex justify-center space-x-6 mt-2">
            <div className="text-center">
              <p className="font-bold">{stats.rounds}</p>
              <p className="text-xs text-gray-500">Rounds</p>
            </div>
            <div className="text-center">
              <p className="font-bold">{stats.courses}</p>
              <p className="text-xs text-gray-500">Courses</p>
            </div>
          </div>
        </div>
        
        <Card className="rounded-t-xl">
          <CardContent className="pt-6">
            <div className="border-b border-gray-200 pb-4 mb-4">
              <Button
                variant="outline"
                className="w-full py-3 border border-primary text-primary rounded-lg font-medium hover:bg-primary hover:bg-opacity-5 transition"
                onClick={() => navigate('/onboarding')}
              >
                Edit Profile
              </Button>
            </div>
            
            <div className="border-b border-gray-200 pb-4 mb-4">
              <h3 className="font-montserrat font-bold mb-3">About Me</h3>
              <p className="text-gray-700">{user?.bio || 'No bio provided yet.'}</p>
            </div>
            
            <div className="border-b border-gray-200 pb-4 mb-4">
              <h3 className="font-montserrat font-bold mb-3">Golf Stats</h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-gray-100 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Avg. Score</p>
                  <p className="text-xl font-bold text-primary">
                    {golfStats.avgScore !== null ? Math.round(golfStats.avgScore) : '—'}
                  </p>
                </div>
                <div className="bg-gray-100 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Best Round</p>
                  <p className="text-xl font-bold text-primary">
                    {golfStats.bestRound !== null ? golfStats.bestRound : '—'}
                  </p>
                </div>
                <div className="bg-gray-100 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Rounds in {currentYear}</p>
                  <p className="text-xl font-bold text-primary">{golfStats.roundsThisYear}</p>
                </div>
              </div>
            </div>
            
            <div className="mb-4">
              <h3 className="font-montserrat font-bold mb-3">Favorite Course</h3>
              {favoriteCourse ? (
                <div className="bg-gray-100 rounded-lg p-3 flex items-center">
                  <div className="w-14 h-14 rounded-lg overflow-hidden mr-3">
                    <img 
                      src={favoriteCourse.course.imageUrl || `https://via.placeholder.com/80?text=${encodeURIComponent(favoriteCourse.course.name)}`} 
                      alt={favoriteCourse.course.name} 
                      className="w-full h-full object-cover" 
                    />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium">{favoriteCourse.course.name}</h4>
                    <p className="text-xs text-gray-500">Played {favoriteCourse.count} time{favoriteCourse.count !== 1 ? 's' : ''}</p>
                  </div>
                  {favoriteCourse.bestScore !== Infinity && (
                    <span className="text-xs bg-primary bg-opacity-10 text-primary px-2 py-1 rounded-full">
                      Best: {favoriteCourse.bestScore}
                    </span>
                  )}
                </div>
              ) : (
                <div className="bg-gray-100 rounded-lg p-6 text-center">
                  <p className="text-gray-500">Post a round with a course tagged to see your favorite!</p>
                </div>
              )}
            </div>
            
            <div className="mb-4">
              <h3 className="font-montserrat font-bold mb-3">Recent Round</h3>
              {recentRound ? (
                <div className="bg-gray-100 rounded-lg p-3">
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="font-medium">{recentRound.courseName}</h4>
                    <span className="text-xs bg-primary bg-opacity-10 text-primary px-2 py-1 rounded-full">
                      {recentRound.score}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">
                    {new Date(recentRound.date ?? Date.now()).toLocaleDateString()}
                  </p>
                </div>
              ) : (
                <div className="bg-gray-100 rounded-lg p-6 text-center">
                  <p className="text-gray-500">Post a round with your score to see it here!</p>
                </div>
              )}
            </div>
            
            <div className="border-t border-gray-200 pt-4">
              <div className="bg-yellow-50 rounded-xl p-4 mb-3">
                <div className="flex items-start">
                  <div className="mr-3 bg-yellow-500 text-white rounded-full w-10 h-10 flex items-center justify-center">
                    <Crown className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-montserrat font-bold text-yellow-600 mb-1">
                      {isPremium ? 'Premium Active' : 'Upgrade to Premium'}
                    </h3>
                    <p className="text-sm text-gray-700 mb-3">
                      {isPremium
                        ? `You have unlimited swipes and premium access${premium?.premiumExpiresAt ? ` until ${new Date(premium.premiumExpiresAt).toLocaleDateString()}` : ''}.`
                        : "Unlock unlimited swipes, instant connections, advanced filters, and see who's interested in you."}
                    </p>
                    <Button
                      onClick={() => navigate('/premium')}
                      className="bg-yellow-500 text-white px-4 py-2 rounded-lg font-medium text-sm hover:bg-yellow-600 transition"
                    >
                      {isPremium ? 'Manage Premium' : 'See Benefits'}
                    </Button>
                  </div>
                </div>
              </div>
              
              <Button
                variant="outline"
                className="w-full mt-4 text-red-500 border-red-500 hover:bg-red-50"
                onClick={handleLogout}
              >
                Logout
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Notification settings sheet */}
      <NotificationSettingsSheet
        isOpen={showNotificationSettings}
        onClose={() => setShowNotificationSettings(false)}
      />

      <BottomNav />
    </div>
  );
}
