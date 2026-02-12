import { useState, useMemo, useRef, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { AppHeader } from '@/components/ui/app-header';
import { BottomNav } from '@/components/ui/bottom-nav';
import { NotificationSettingsSheet } from '@/components/ui/notification-settings-sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { PostWithUserAndCourse, CommentWithUser } from '@/client/src/types';
import { Course, User } from '@shared/schema';
import { useAuth } from '@/hooks/use-auth';
import { Plus, Heart, MessageSquare, Share2, Camera, Calendar, ClipboardList, UserPlus, X, Check, Tag, Send, ChevronLeft, ChevronRight, MapPin, MoreHorizontal, Trash2, Edit2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useChatStore } from '@/stores/chatStore';
import { getMockProfiles } from '@/mocks/chat.mock';

// Extended post type to include imageUrls
interface ExtendedPost extends PostWithUserAndCourse {
  imageUrls?: string[];
}

// Photo carousel component
function PhotoCarousel({ images }: { images: string[] }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  
  if (images.length === 0) return null;
  if (images.length === 1) {
    return (
      <div className="rounded-lg overflow-hidden mb-3">
        <img src={images[0]} alt="Post" className="w-full object-cover max-h-96" />
      </div>
    );
  }
  
  return (
    <div className="relative rounded-lg overflow-hidden mb-3">
      <img 
        src={images[currentIndex]} 
        alt={`Post ${currentIndex + 1}`} 
        className="w-full object-cover max-h-96"
      />
      
      {/* Navigation arrows */}
      {currentIndex > 0 && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setCurrentIndex(prev => prev - 1);
          }}
          className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white w-8 h-8 rounded-full flex items-center justify-center transition"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {currentIndex < images.length - 1 && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setCurrentIndex(prev => prev + 1);
          }}
          className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white w-8 h-8 rounded-full flex items-center justify-center transition"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
      
      {/* Dots indicator */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
        {images.map((_, idx) => (
          <button
            key={idx}
            onClick={(e) => {
              e.stopPropagation();
              setCurrentIndex(idx);
            }}
            className={`w-2 h-2 rounded-full transition ${
              idx === currentIndex ? 'bg-white' : 'bg-white/50'
            }`}
          />
        ))}
      </div>
      
      {/* Counter */}
      <div className="absolute top-3 right-3 bg-black/50 text-white text-xs px-2 py-1 rounded-full">
        {currentIndex + 1}/{images.length}
      </div>
    </div>
  );
}

export default function FeedPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [postContent, setPostContent] = useState('');
  const [courseName, setCourseName] = useState('');
  const [courseId, setCourseId] = useState<number | null>(null);
  const [score, setScore] = useState('');
  const [playedDate, setPlayedDate] = useState('');
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);
  const [taggedFriendIds, setTaggedFriendIds] = useState<string[]>([]);
  const [showFriendSelector, setShowFriendSelector] = useState(false);
  const [postPhotos, setPostPhotos] = useState<string[]>([]);
  const photoInputRef = useRef<HTMLInputElement>(null);
  
  // Post detail modal state
  const [selectedPost, setSelectedPost] = useState<ExtendedPost | null>(null);
  const [postDetailOpen, setPostDetailOpen] = useState(false);
  const [newComment, setNewComment] = useState('');
  
  // Edit post state
  const [editingPost, setEditingPost] = useState<ExtendedPost | null>(null);
  const [editPostOpen, setEditPostOpen] = useState(false);
  const [editContent, setEditContent] = useState('');
  
  // Post menu state
  const [menuOpenPostId, setMenuOpenPostId] = useState<number | null>(null);
  
  // Tagged posts panel state
  const [showTaggedPosts, setShowTaggedPosts] = useState(false);
  
  // Delete confirmation state
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [postToDelete, setPostToDelete] = useState<number | null>(null);
  
  // Use chatStore for friends (same source as Matches page)
  const chatStore = useChatStore(user?.id?.toString() || 'current-user');
  const chatStoreFriends = chatStore.friends;
  
  // Get mock profiles for display info
  const mockProfiles = useMemo(() => getMockProfiles(), []);
  
  // Fetch posts
  const { data: posts = [], isLoading: postsLoading } = useQuery<ExtendedPost[]>({
    queryKey: ['/api/posts'],
  });
  
  // Fetch courses for autocomplete
  const { data: courses = [] } = useQuery<Course[]>({
    queryKey: ['/api/courses'],
  });
  
  // Also fetch server-side friends for fallback
  const { data: serverFriends = [] } = useQuery<User[]>({
    queryKey: ['/api/friends'],
  });
  
  // Fetch tagged posts
  const { data: taggedPosts = [] } = useQuery<ExtendedPost[]>({
    queryKey: ['/api/tagged-posts'],
    enabled: !!user,
  });
  
  // Fetch comments for selected post
  const { data: postComments = [], isLoading: commentsLoading } = useQuery<CommentWithUser[]>({
    queryKey: ['/api/posts', selectedPost?.id, 'comments'],
    queryFn: async () => {
      if (!selectedPost) return [];
      const res = await fetch(`/api/posts/${selectedPost.id}/comments`, {
        credentials: 'include',
      });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedPost,
  });
  
  // Update selectedPost when posts data changes
  useEffect(() => {
    if (selectedPost && posts.length > 0) {
      const updatedPost = posts.find(p => p.id === selectedPost.id);
      if (updatedPost) {
        setSelectedPost(updatedPost);
      }
    }
  }, [posts, selectedPost?.id]);
  
  // Filter feed to show only posts from friends + posts where user is tagged
  const filteredPosts = useMemo(() => {
    if (!user) return posts;
    
    // Get friend IDs
    const friendIds = new Set<number>();
    chatStoreFriends.forEach(f => friendIds.add(parseInt(f.id) || 0));
    serverFriends.forEach(f => friendIds.add(f.id));
    
    return posts.filter(post => {
      // Show post if:
      // 1. It's from the current user
      if (post.userId === user.id) return true;
      // 2. It's from a friend
      if (friendIds.has(post.userId)) return true;
      // 3. Current user is tagged in the post
      if (post.taggedUserIds && post.taggedUserIds.includes(user.id)) return true;
      return false;
    });
  }, [posts, user, chatStoreFriends, serverFriends]);
  
  // Combine chatStore friends with server friends for a complete list
  const allFriends = useMemo(() => {
    const chatFriends = chatStoreFriends.map(f => ({
      id: parseInt(f.id) || 0,
      fullName: f.fullName || f.name || 'Unknown',
      profilePicture: f.photos?.[0] || null,
      skillLevel: f.skillLevel || null,
    }));
    
    const combined = [...chatFriends];
    for (const sf of serverFriends) {
      if (!combined.some(f => f.id === sf.id)) {
        combined.push({
          id: sf.id,
          fullName: sf.fullName,
          profilePicture: sf.profilePicture,
          skillLevel: sf.skillLevel,
        });
      }
    }
    return combined;
  }, [chatStoreFriends, serverFriends]);
  
  // Create post mutation
  const createPostMutation = useMutation({
    mutationFn: async (data: { 
      content: string, 
      courseId?: number, 
      score?: number, 
      playedDate?: string,
      taggedUserIds?: number[],
      imageUrl?: string,
      imageUrls?: string[]
    }) => {
      const postData = {
        content: data.content,
        ...(data.courseId && { courseId: data.courseId }),
        ...(data.score && { score: parseInt(String(data.score)) }),
        ...(data.playedDate && { playedDate: data.playedDate }),
        ...(data.taggedUserIds && data.taggedUserIds.length > 0 && { taggedUserIds: data.taggedUserIds }),
        ...(data.imageUrl && { imageUrl: data.imageUrl }),
        ...(data.imageUrls && data.imageUrls.length > 0 && { imageUrls: data.imageUrls }),
      };
      
      const res = await apiRequest('POST', '/api/posts', postData);
      return res.json();
    },
    onSuccess: () => {
      const taggedCount = taggedFriendIds.length;
      toast({
        title: "Post created!",
        description: taggedCount > 0 
          ? `Your post has been published. ${taggedCount} friend${taggedCount > 1 ? 's' : ''} will be notified.`
          : "Your post has been published.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/posts'] });
      // Also invalidate user posts for profile page KPIs
      if (user?.id) {
        queryClient.invalidateQueries({ queryKey: [`/api/users/${user.id}/posts`] });
      }
      setCreatePostOpen(false);
      
      // Reset form
      setPostContent('');
      setCourseName('');
      setCourseId(null);
      setScore('');
      setPlayedDate('');
      setTaggedFriendIds([]);
      setPostPhotos([]);
    },
    onError: (error) => {
      toast({
        title: "Failed to create post",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  // Edit post mutation
  const editPostMutation = useMutation({
    mutationFn: async ({ postId, content }: { postId: number; content: string }) => {
      const res = await apiRequest('PUT', `/api/posts/${postId}`, { content });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Post updated!" });
      queryClient.invalidateQueries({ queryKey: ['/api/posts'] });
      // Also invalidate user posts for profile page KPIs
      if (user?.id) {
        queryClient.invalidateQueries({ queryKey: [`/api/users/${user.id}/posts`] });
      }
      setEditPostOpen(false);
      setEditingPost(null);
      setEditContent('');
    },
    onError: (error) => {
      toast({
        title: "Failed to update post",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  // Delete post mutation
  const deletePostMutation = useMutation({
    mutationFn: async (postId: number) => {
      const res = await apiRequest('DELETE', `/api/posts/${postId}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Post deleted" });
      queryClient.invalidateQueries({ queryKey: ['/api/posts'] });
      // Also invalidate user posts for profile page KPIs
      if (user?.id) {
        queryClient.invalidateQueries({ queryKey: [`/api/users/${user.id}/posts`] });
      }
      setDeleteConfirmOpen(false);
      setPostToDelete(null);
      if (postDetailOpen) {
        setPostDetailOpen(false);
        setSelectedPost(null);
      }
    },
    onError: (error) => {
      toast({
        title: "Failed to delete post",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  // Like mutation
  const likeMutation = useMutation({
    mutationFn: async ({ postId, hasLiked }: { postId: number; hasLiked: boolean }) => {
      if (hasLiked) {
        const res = await apiRequest('DELETE', `/api/posts/${postId}/likes`);
        return res.json();
      } else {
        const res = await apiRequest('POST', `/api/posts/${postId}/likes`);
        return res.json();
      }
    },
    onSuccess: (data, variables) => {
      // Update the posts query cache directly
      queryClient.setQueryData<ExtendedPost[]>(['/api/posts'], (oldPosts) => {
        if (!oldPosts) return oldPosts;
        return oldPosts.map(post => {
          if (post.id === variables.postId) {
            return {
              ...post,
              likeCount: data.count,
              hasLiked: data.hasLiked,
            };
          }
          return post;
        });
      });
      
      // Also update tagged-posts if open
      queryClient.setQueryData<ExtendedPost[]>(['/api/tagged-posts'], (oldPosts) => {
        if (!oldPosts) return oldPosts;
        return oldPosts.map(post => {
          if (post.id === variables.postId) {
            return {
              ...post,
              likeCount: data.count,
              hasLiked: data.hasLiked,
            };
          }
          return post;
        });
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to update like",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  // Comment mutation
  const commentMutation = useMutation({
    mutationFn: async ({ postId, content }: { postId: number; content: string }) => {
      const res = await fetch(`/api/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ content }),
      });
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || 'Failed to post comment');
      }
      return res.json();
    },
    onSuccess: (newComment, variables) => {
      setNewComment('');
      
      // Update comments cache directly
      queryClient.setQueryData<CommentWithUser[]>(
        ['/api/posts', variables.postId, 'comments'], 
        (oldComments) => {
          if (!oldComments) return [newComment];
          return [...oldComments, newComment];
        }
      );
      
      // Update the comment count in posts
      queryClient.setQueryData<ExtendedPost[]>(['/api/posts'], (oldPosts) => {
        if (!oldPosts) return oldPosts;
        return oldPosts.map(post => {
          if (post.id === variables.postId) {
            return {
              ...post,
              commentCount: (post.commentCount || 0) + 1,
            };
          }
          return post;
        });
      });
      
      toast({
        title: "Comment posted!",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to post comment",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  // Handle post creation
  const handleCreatePost = () => {
    if (!postContent.trim()) {
      toast({
        title: "Missing content",
        description: "Please add some text to your post",
        variant: "destructive",
      });
      return;
    }
    
    createPostMutation.mutate({
      content: postContent,
      courseId: courseId ?? undefined,
      score: score ? parseInt(score) : undefined,
      playedDate: playedDate || undefined,
      taggedUserIds: taggedFriendIds.length > 0 ? taggedFriendIds.map(id => parseInt(id) || 0).filter(id => id > 0) : undefined,
      imageUrl: postPhotos.length > 0 ? postPhotos[0] : undefined,
      imageUrls: postPhotos.length > 0 ? postPhotos : undefined,
    });
  };
  
  // Handle photo upload
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      const remainingSlots = 6 - postPhotos.length;
      const filesToProcess = files.slice(0, remainingSlots);
      
      const processors = filesToProcess.map(file => {
        return new Promise<string>((resolve) => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          const img = new Image();

          img.onload = () => {
            const maxDimension = 1200;
            let { width, height } = img;

            if (width > height) {
              if (width > maxDimension) {
                height = (height * maxDimension) / width;
                width = maxDimension;
              }
            } else {
              if (height > maxDimension) {
                width = (width * maxDimension) / height;
                height = maxDimension;
              }
            }

            canvas.width = width;
            canvas.height = height;
            ctx?.drawImage(img, 0, 0, width, height);
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);
            resolve(compressedBase64);
          };

          img.onerror = () => {
            const reader = new FileReader();
            reader.onload = (e) => {
              resolve(e.target?.result as string);
            };
            reader.readAsDataURL(file);
          };

          img.src = URL.createObjectURL(file);
        });
      });

      Promise.all(processors).then((base64Images) => {
        setPostPhotos(prev => [...prev, ...base64Images]);
      });
    }
  };
  
  const removePhoto = (index: number) => {
    setPostPhotos(prev => prev.filter((_, i) => i !== index));
  };
  
  // Toggle friend tag selection
  const toggleFriendTag = (friendId: number) => {
    const friendIdStr = friendId.toString();
    setTaggedFriendIds(prev => {
      const isAlreadyTagged = prev.includes(friendIdStr);
      if (isAlreadyTagged) {
        return prev.filter(id => id !== friendIdStr);
      } else {
        return [...prev, friendIdStr];
      }
    });
  };
  
  // Remove a tagged friend
  const removeTaggedFriend = (friendId: number) => {
    setTaggedFriendIds(prev => prev.filter(id => id !== friendId.toString()));
  };
  
  // Get tagged friends data for display
  const taggedFriendsData = useMemo(() => {
    return taggedFriendIds.map(id => allFriends.find(f => f.id.toString() === id)).filter(Boolean);
  }, [taggedFriendIds, allFriends]);

  const handleNotificationsClick = () => {
    setShowNotificationSettings(true);
  };

  // Filter courses based on input
  const filteredCourses = courses.filter(course => 
    course.name.toLowerCase().includes(courseName.toLowerCase())
  );
  
  // Open post detail modal
  const openPostDetail = (post: ExtendedPost) => {
    setSelectedPost(post);
    setPostDetailOpen(true);
  };
  
  // Handle comment submission
  const handleSubmitComment = () => {
    if (!newComment.trim() || !selectedPost) return;
    commentMutation.mutate({ postId: selectedPost.id, content: newComment.trim() });
  };
  
  // Handle like toggle
  const handleLikeToggle = (post: ExtendedPost) => {
    likeMutation.mutate({ postId: post.id, hasLiked: post.hasLiked || false });
  };
  
  // Handle edit post
  const handleEditPost = (post: ExtendedPost) => {
    setEditingPost(post);
    setEditContent(post.content);
    setEditPostOpen(true);
    setMenuOpenPostId(null);
  };
  
  // Handle delete post confirmation
  const handleDeleteConfirm = (postId: number) => {
    setPostToDelete(postId);
    setDeleteConfirmOpen(true);
    setMenuOpenPostId(null);
  };
  
  // Recent tagged posts (last 3)
  const recentTaggedPosts = useMemo(() => {
    return taggedPosts.slice(0, 3);
  }, [taggedPosts]);
  
  // Get images for a post (combine imageUrl and imageUrls)
  const getPostImages = (post: ExtendedPost): string[] => {
    if (post.imageUrls && post.imageUrls.length > 0) {
      return post.imageUrls;
    }
    if (post.imageUrl) {
      return [post.imageUrl];
    }
    return [];
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <AppHeader title="Feed" onNotificationsClick={handleNotificationsClick} />
      
      <div className="pt-16 pb-20">
        <div className="p-4">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-montserrat font-bold text-primary">Feed</h2>
            <div className="flex items-center gap-2">
              {/* Tagged posts button */}
              <div className="relative">
                <Button 
                  onClick={() => setShowTaggedPosts(!showTaggedPosts)}
                  variant="outline"
                  className={`w-10 h-10 rounded-full flex items-center justify-center shadow-sm ${taggedPosts.length > 0 ? 'border-primary' : ''}`}
                >
                  <Tag className={`h-5 w-5 ${taggedPosts.length > 0 ? 'text-primary' : 'text-gray-500'}`} />
                </Button>
                {taggedPosts.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                    {taggedPosts.length > 9 ? '9+' : taggedPosts.length}
                  </span>
                )}
                
                {/* Tagged posts dropdown */}
                {showTaggedPosts && (
                  <div className="absolute right-0 top-12 w-80 bg-white rounded-xl shadow-lg border z-50 overflow-hidden">
                    <div className="p-3 border-b bg-gray-50">
                      <h3 className="font-semibold text-gray-800">Tagged Posts</h3>
                      <p className="text-xs text-gray-500">Posts you've been tagged in</p>
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                      {recentTaggedPosts.length > 0 ? (
                        recentTaggedPosts.map(post => (
                          <div 
                            key={post.id}
                            onClick={() => {
                              openPostDetail(post);
                              setShowTaggedPosts(false);
                            }}
                            className="p-3 hover:bg-gray-50 cursor-pointer border-b last:border-b-0"
                          >
                            <div className="flex items-start gap-3">
                              <img 
                                src={post.user?.profilePicture || `https://ui-avatars.com/api/?name=${post.user?.fullName || 'User'}`} 
                                alt={post.user?.fullName} 
                                className="w-10 h-10 rounded-full object-cover"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm">{post.user?.fullName} tagged you</p>
                                <p className="text-xs text-gray-500 truncate">{post.content}</p>
                                <p className="text-xs text-gray-400 mt-1">
                                  {new Date(post.createdAt).toLocaleDateString()}
                                </p>
                              </div>
                              {getPostImages(post).length > 0 && (
                                <img 
                                  src={getPostImages(post)[0]}
                                  alt="Post"
                                  className="w-12 h-12 rounded object-cover"
                                />
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="p-6 text-center text-gray-500">
                          <Tag className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                          <p className="text-sm">No tagged posts yet</p>
                        </div>
                      )}
                    </div>
                    {taggedPosts.length > 3 && (
                      <div className="p-2 border-t bg-gray-50 text-center">
                        <button className="text-primary text-sm font-medium">
                          View all {taggedPosts.length} tagged posts
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              {/* Create post button */}
              <Button 
                onClick={() => setCreatePostOpen(true)}
                className="w-10 h-10 bg-primary rounded-full flex items-center justify-center text-white shadow-md"
              >
                <Plus className="h-5 w-5" />
              </Button>
            </div>
          </div>
          
          {/* Posts feed */}
          <div className="space-y-6">
            {postsLoading ? (
              <div className="py-8 text-center">
                <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                <p className="text-gray-500">Loading posts...</p>
              </div>
            ) : filteredPosts.length > 0 ? (
              filteredPosts.map(post => (
                <div key={post.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
                  <div className="p-4">
                    {/* Post header */}
                    <div className="flex items-center mb-3">
                      <div className="w-10 h-10 rounded-full overflow-hidden mr-3">
                        <img 
                          src={post.user?.profilePicture || `https://ui-avatars.com/api/?name=${post.user?.fullName || 'User'}`} 
                          alt={post.user?.fullName || 'User'} 
                          className="w-full h-full object-cover" 
                        />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">{post.user?.fullName}</h4>
                        <p className="text-xs text-gray-500">
                          {new Date(post.createdAt).toLocaleDateString('en-US', { 
                            year: 'numeric', 
                            month: 'short', 
                            day: 'numeric' 
                          })}
                        </p>
                      </div>
                      {/* Post menu for owner */}
                      {user && post.userId === user.id && (
                        <div className="relative">
                          <button 
                            onClick={() => setMenuOpenPostId(menuOpenPostId === post.id ? null : post.id)}
                            className="p-2 hover:bg-gray-100 rounded-full"
                          >
                            <MoreHorizontal className="h-5 w-5 text-gray-500" />
                          </button>
                          {menuOpenPostId === post.id && (
                            <div className="absolute right-0 top-10 w-36 bg-white rounded-lg shadow-lg border z-50 overflow-hidden">
                              <button 
                                onClick={() => handleEditPost(post)}
                                className="w-full flex items-center px-4 py-2 hover:bg-gray-50 text-left"
                              >
                                <Edit2 className="h-4 w-4 mr-2" />
                                Edit
                              </button>
                              <button 
                                onClick={() => handleDeleteConfirm(post.id)}
                                className="w-full flex items-center px-4 py-2 hover:bg-gray-50 text-left text-red-600"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    
                    {/* Tagged users display - prominent on card */}
                    {post.taggedUsers && post.taggedUsers.length > 0 && (
                      <div className="flex items-center gap-2 mb-3 bg-blue-50 rounded-lg px-3 py-2">
                        <UserPlus className="h-4 w-4 text-blue-500 flex-shrink-0" />
                        <div className="flex items-center flex-wrap gap-1 text-sm">
                          <span className="text-gray-600">with</span>
                          {post.taggedUsers.map((taggedUser, index) => (
                            <span key={taggedUser.id}>
                              <span className="text-blue-600 font-medium">{taggedUser.fullName}</span>
                              {index < post.taggedUsers!.length - 1 && 
                                <span className="text-gray-500">{index === post.taggedUsers!.length - 2 ? ' and ' : ', '}</span>
                              }
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {/* Post content */}
                    <p className="text-gray-700 mb-3">{post.content}</p>
                    
                    {/* Course info card - visible on main feed */}
                    {post.courseId && post.course && (
                      <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg p-3 mb-3">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center mr-3">
                            <MapPin className="h-5 w-5 text-green-600" />
                          </div>
                          <div className="flex-1">
                            <h5 className="font-semibold text-green-800">{post.course.name}</h5>
                            <div className="flex items-center gap-3 text-sm">
                              {post.score && (
                                <span className="text-green-600 font-medium">Score: {post.score}</span>
                              )}
                              {post.playedDate && (
                                <span className="text-gray-500">
                                  {new Date(post.playedDate).toLocaleDateString('en-US', { 
                                    month: 'short', 
                                    day: 'numeric' 
                                  })}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {/* Photo carousel */}
                    <PhotoCarousel images={getPostImages(post)} />
                    
                    {/* Actions */}
                    <div className="flex justify-between items-center text-sm pt-2 border-t border-gray-100">
                      <div className="flex space-x-4">
                        <button 
                          onClick={() => handleLikeToggle(post)}
                          disabled={likeMutation.isPending}
                          className={`flex items-center ${post.hasLiked ? 'text-red-500' : 'text-gray-500'} hover:text-red-500 transition disabled:opacity-50`}
                        >
                          <Heart className={`h-5 w-5 mr-1 ${post.hasLiked ? 'fill-current' : ''}`} />
                          {(post.likeCount || 0) > 0 && <span>{post.likeCount}</span>}
                        </button>
                        <button 
                          onClick={() => openPostDetail(post)}
                          className="flex items-center text-gray-500 hover:text-primary transition"
                        >
                          <MessageSquare className="h-5 w-5 mr-1" />
                          {(post.commentCount || 0) > 0 && <span>{post.commentCount}</span>}
                        </button>
                      </div>
                      <button className="text-gray-500 hover:text-primary transition">
                        <Share2 className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-white rounded-xl shadow-sm p-8 text-center">
                <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M2 5a2 2 0 012-2h8a2 2 0 012 2v10a2 2 0 002 2H4a2 2 0 01-2-2V5zm3 1h6v4H5V6zm6 6H5v2h6v-2z" clipRule="evenodd" />
                    <path d="M15 7h1a2 2 0 012 2v5.5a1.5 1.5 0 01-3 0V7z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-700 mb-1">No Posts Yet</h3>
                <p className="text-gray-500 mb-4">Connect with friends to see their posts or share your own golf experience!</p>
                <Button 
                  onClick={() => setCreatePostOpen(true)}
                  className="bg-primary text-white"
                >
                  Create Post
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {/* Create Post Modal */}
      <Dialog open={createPostOpen} onOpenChange={setCreatePostOpen}>
        <DialogContent className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-montserrat font-bold text-primary">Create Post</DialogTitle>
          </DialogHeader>
          
          <div className="p-4">
            <div className="flex items-center mb-4">
              <div className="w-10 h-10 rounded-full overflow-hidden mr-3">
                <img 
                  src={user?.profilePicture || `https://ui-avatars.com/api/?name=${user?.fullName || 'User'}`} 
                  alt={user?.fullName || 'User'} 
                  className="w-full h-full object-cover" 
                />
              </div>
              <div>
                <h4 className="font-medium">{user?.fullName}</h4>
                <p className="text-xs text-gray-500">Posting publicly</p>
              </div>
            </div>
            
            <Textarea
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              className="w-full p-3 border border-gray-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary resize-none mb-4"
              placeholder="What's on your mind?"
              rows={4}
            />
            
            {/* Photo upload section */}
            <div className="mb-4">
              {postPhotos.length > 0 ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {postPhotos.map((photo, index) => (
                      <div key={index} className="relative aspect-square rounded-lg overflow-hidden">
                        <img 
                          src={photo} 
                          alt={`Upload ${index + 1}`} 
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removePhoto(index)}
                          className="absolute top-1 right-1 bg-black/60 hover:bg-black/80 text-white w-6 h-6 rounded-full flex items-center justify-center"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    {postPhotos.length < 6 && (
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="aspect-square rounded-lg border-2 border-dashed border-gray-300 hover:border-primary bg-gray-50 hover:bg-gray-100 flex flex-col items-center justify-center transition-colors"
                      >
                        <Plus className="h-5 w-5 text-gray-400" />
                        <span className="text-xs text-gray-500 mt-1">Add</span>
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 text-center">{postPhotos.length} of 6 photos</p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="w-full border border-dashed border-gray-400 rounded-lg p-6 text-center hover:border-primary hover:bg-gray-50 transition cursor-pointer"
                >
                  <Camera className="h-6 w-6 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-500">Add Photos</p>
                  <p className="text-xs text-gray-400 mt-1">Up to 6 photos</p>
                </button>
              )}
              <input 
                type="file" 
                ref={photoInputRef}
                className="hidden" 
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
              />
            </div>
            
            <div className="mb-5">
              <label className="block text-gray-700 text-sm font-medium mb-2">Add Golf Round Details</label>
              <div className="space-y-3">
                <div className="flex items-center">
                  <div className="w-8 text-center">
                    <MapPin className="h-4 w-4 text-primary mx-auto" />
                  </div>
                  <Input
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    className="flex-1 p-2 border border-gray-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Course name"
                  />
                </div>
                
                {courseName && filteredCourses.length > 0 && (
                  <div className="ml-8 border rounded-lg max-h-32 overflow-y-auto">
                    {filteredCourses.map(course => (
                      <div 
                        key={course.id}
                        className="p-2 hover:bg-gray-100 cursor-pointer"
                        onClick={() => {
                          setCourseName(course.name);
                          setCourseId(course.id);
                        }}
                      >
                        {course.name}
                      </div>
                    ))}
                  </div>
                )}
                
                <div className="flex items-center">
                  <div className="w-8 text-center">
                    <ClipboardList className="h-4 w-4 text-primary mx-auto" />
                  </div>
                  <Input
                    type="number"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    className="flex-1 p-2 border border-gray-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Your score"
                  />
                </div>
                
                <div className="flex items-center">
                  <div className="w-8 text-center">
                    <Calendar className="h-4 w-4 text-primary mx-auto" />
                  </div>
                  <Input
                    type="date"
                    value={playedDate}
                    onChange={(e) => setPlayedDate(e.target.value)}
                    className="flex-1 p-2 border border-gray-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary bg-white"
                  />
                </div>
              </div>
            </div>
            
            {/* Tag Friends Section */}
            <div className="mb-5">
              <label className="block text-gray-700 text-sm font-medium mb-2">Tag Friends</label>
              
              {/* Tagged friends display */}
              {taggedFriendsData.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {taggedFriendsData.map(friend => friend && (
                    <div 
                      key={friend.id}
                      className="flex items-center bg-primary/10 text-primary rounded-full px-3 py-1 text-sm"
                    >
                      <img 
                        src={friend.profilePicture || `https://ui-avatars.com/api/?name=${friend.fullName}`} 
                        alt={friend.fullName}
                        className="w-5 h-5 rounded-full mr-2"
                      />
                      <span>{friend.fullName}</span>
                      <button 
                        onClick={() => removeTaggedFriend(friend.id)}
                        className="ml-2 hover:bg-primary/20 rounded-full p-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              
              {/* Add friends button */}
              <button
                type="button"
                onClick={() => setShowFriendSelector(!showFriendSelector)}
                className="flex items-center text-primary hover:bg-primary/10 rounded-lg px-3 py-2 transition"
              >
                <UserPlus className="h-4 w-4 mr-2" />
                <span className="text-sm">{taggedFriendsData.length > 0 ? 'Tag more friends' : 'Tag friends in this post'}</span>
              </button>
              
              {/* Friend selector dropdown */}
              {showFriendSelector && (
                <div className="mt-2 border rounded-lg max-h-48 overflow-y-auto bg-white shadow-sm">
                  {allFriends.length > 0 ? (
                    allFriends.map(friend => {
                      const isTagged = taggedFriendIds.includes(friend.id.toString());
                      return (
                        <div 
                          key={friend.id}
                          onClick={() => toggleFriendTag(friend.id)}
                          className={`flex items-center p-3 cursor-pointer hover:bg-gray-50 transition ${isTagged ? 'bg-primary/5' : ''}`}
                        >
                          <img 
                            src={friend.profilePicture || `https://ui-avatars.com/api/?name=${friend.fullName}`} 
                            alt={friend.fullName}
                            className="w-10 h-10 rounded-full mr-3"
                          />
                          <div className="flex-1">
                            <p className="font-medium text-gray-900">{friend.fullName}</p>
                            {friend.skillLevel && (
                              <p className="text-xs text-gray-500">{friend.skillLevel} golfer</p>
                            )}
                          </div>
                          {isTagged && (
                            <div className="w-6 h-6 bg-primary rounded-full flex items-center justify-center">
                              <Check className="h-4 w-4 text-white" />
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-4 text-center text-gray-500">
                      <p className="text-sm">No friends yet</p>
                      <p className="text-xs mt-1">Go to Matches and add friends to tag them in posts!</p>
                    </div>
                  )}
                </div>
              )}
            </div>
            
            <Button
              onClick={handleCreatePost}
              disabled={createPostMutation.isPending || !postContent.trim()}
              className="w-full py-3 bg-primary text-white rounded-full font-medium shadow-md hover:bg-opacity-90 transition"
            >
              {createPostMutation.isPending ? "Posting..." : "Post"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Edit Post Modal */}
      <Dialog open={editPostOpen} onOpenChange={setEditPostOpen}>
        <DialogContent className="bg-white rounded-xl w-full max-w-md">
          <DialogHeader>
            <DialogTitle className="font-montserrat font-bold text-primary">Edit Post</DialogTitle>
          </DialogHeader>
          <div className="p-4">
            <Textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="w-full p-3 border border-gray-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary resize-none mb-4"
              placeholder="What's on your mind?"
              rows={4}
            />
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => setEditPostOpen(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (editingPost) {
                    editPostMutation.mutate({ postId: editingPost.id, content: editContent });
                  }
                }}
                disabled={editPostMutation.isPending || !editContent.trim()}
                className="flex-1 bg-primary text-white"
              >
                {editPostMutation.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="bg-white rounded-xl w-full max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-montserrat font-bold text-red-600">Delete Post</DialogTitle>
          </DialogHeader>
          <div className="p-4">
            <p className="text-gray-600 mb-4">Are you sure you want to delete this post? This action cannot be undone.</p>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => setDeleteConfirmOpen(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (postToDelete) {
                    deletePostMutation.mutate(postToDelete);
                  }
                }}
                disabled={deletePostMutation.isPending}
                className="flex-1 bg-red-600 text-white hover:bg-red-700"
              >
                {deletePostMutation.isPending ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Post Detail Modal (Instagram-style with comments) */}
      <Dialog open={postDetailOpen} onOpenChange={setPostDetailOpen}>
        <DialogContent className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-hidden p-0">
          {selectedPost && (
            <div className="flex flex-col h-full max-h-[90vh]">
              {/* Header */}
              <div className="flex items-center p-4 border-b">
                <button 
                  onClick={() => setPostDetailOpen(false)}
                  className="mr-3"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <div className="flex items-center flex-1">
                  <img 
                    src={selectedPost.user?.profilePicture || `https://ui-avatars.com/api/?name=${selectedPost.user?.fullName || 'User'}`} 
                    alt={selectedPost.user?.fullName} 
                    className="w-8 h-8 rounded-full mr-3"
                  />
                  <span className="font-semibold">{selectedPost.user?.fullName}</span>
                </div>
                {/* Menu for own posts */}
                {user && selectedPost.userId === user.id && (
                  <div className="relative">
                    <button 
                      onClick={() => setMenuOpenPostId(menuOpenPostId === selectedPost.id ? null : selectedPost.id)}
                      className="p-2 hover:bg-gray-100 rounded-full"
                    >
                      <MoreHorizontal className="h-5 w-5 text-gray-500" />
                    </button>
                    {menuOpenPostId === selectedPost.id && (
                      <div className="absolute right-0 top-10 w-36 bg-white rounded-lg shadow-lg border z-50 overflow-hidden">
                        <button 
                          onClick={() => {
                            handleEditPost(selectedPost);
                            setPostDetailOpen(false);
                          }}
                          className="w-full flex items-center px-4 py-2 hover:bg-gray-50 text-left"
                        >
                          <Edit2 className="h-4 w-4 mr-2" />
                          Edit
                        </button>
                        <button 
                          onClick={() => {
                            handleDeleteConfirm(selectedPost.id);
                          }}
                          className="w-full flex items-center px-4 py-2 hover:bg-gray-50 text-left text-red-600"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              {/* Post content */}
              <div className="flex-1 overflow-y-auto">
                {/* Post images */}
                {getPostImages(selectedPost).length > 0 && (
                  <PhotoCarousel images={getPostImages(selectedPost)} />
                )}
                
                {/* Post details */}
                <div className="p-4 border-b">
                  {/* Actions */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-4">
                      <button 
                        onClick={() => handleLikeToggle(selectedPost)}
                        disabled={likeMutation.isPending}
                        className={`${selectedPost.hasLiked ? 'text-red-500' : 'text-gray-700'} hover:text-red-500 transition disabled:opacity-50`}
                      >
                        <Heart className={`h-6 w-6 ${selectedPost.hasLiked ? 'fill-current' : ''}`} />
                      </button>
                      <button className="text-gray-700">
                        <MessageSquare className="h-6 w-6" />
                      </button>
                      <button className="text-gray-700">
                        <Share2 className="h-6 w-6" />
                      </button>
                    </div>
                  </div>
                  
                  {/* Like count */}
                  {(selectedPost.likeCount || 0) > 0 && (
                    <p className="font-semibold text-sm mb-2">{selectedPost.likeCount} like{selectedPost.likeCount !== 1 ? 's' : ''}</p>
                  )}
                  
                  {/* Caption */}
                  <div className="mb-2">
                    <span className="font-semibold mr-2">{selectedPost.user?.fullName}</span>
                    <span className="text-gray-700">{selectedPost.content}</span>
                  </div>
                  
                  {/* Tagged users */}
                  {selectedPost.taggedUsers && selectedPost.taggedUsers.length > 0 && (
                    <div className="flex items-center gap-2 mb-3 bg-blue-50 rounded-lg px-3 py-2">
                      <UserPlus className="h-4 w-4 text-blue-500 flex-shrink-0" />
                      <div className="flex items-center flex-wrap gap-1 text-sm">
                        <span className="text-gray-600">with</span>
                        {selectedPost.taggedUsers.map((taggedUser, index) => (
                          <span key={taggedUser.id}>
                            <span className="text-blue-600 font-medium">{taggedUser.fullName}</span>
                            {index < selectedPost.taggedUsers!.length - 1 && 
                              <span className="text-gray-500">{index === selectedPost.taggedUsers!.length - 2 ? ' and ' : ', '}</span>
                            }
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {/* Course info */}
                  {selectedPost.course && (
                    <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg p-3 mb-3">
                      <div className="flex items-center">
                        <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center mr-3">
                          <MapPin className="h-4 w-4 text-green-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-green-800 text-sm">{selectedPost.course.name}</p>
                          <div className="flex items-center gap-2 text-xs">
                            {selectedPost.score && <span className="text-green-600">Score: {selectedPost.score}</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  {/* Date */}
                  <p className="text-xs text-gray-400 uppercase">
                    {new Date(selectedPost.createdAt).toLocaleDateString('en-US', { 
                      year: 'numeric', 
                      month: 'long', 
                      day: 'numeric' 
                    })}
                  </p>
                </div>
                
                {/* Comments section */}
                <div className="p-4">
                  <h3 className="font-semibold mb-3">Comments</h3>
                  
                  {commentsLoading ? (
                    <div className="py-4 text-center">
                      <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto"></div>
                    </div>
                  ) : postComments.length > 0 ? (
                    <div className="space-y-4">
                      {postComments.map(comment => (
                        <div key={comment.id} className="flex items-start">
                          <img 
                            src={comment.user?.profilePicture || `https://ui-avatars.com/api/?name=${comment.user?.fullName || 'User'}`} 
                            alt={comment.user?.fullName} 
                            className="w-8 h-8 rounded-full mr-3"
                          />
                          <div className="flex-1">
                            <p>
                              <span className="font-semibold mr-2">{comment.user?.fullName}</span>
                              <span className="text-gray-700">{comment.content}</span>
                            </p>
                            <p className="text-xs text-gray-400 mt-1">
                              {new Date(comment.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-4">No comments yet. Be the first to comment!</p>
                  )}
                </div>
              </div>
              
              {/* Comment input */}
              <div className="border-t p-4">
                <div className="flex items-center gap-3">
                  <img 
                    src={user?.profilePicture || `https://ui-avatars.com/api/?name=${user?.fullName || 'User'}`} 
                    alt={user?.fullName} 
                    className="w-8 h-8 rounded-full"
                  />
                  <Input
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1 border-gray-300"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSubmitComment();
                      }
                    }}
                  />
                  <button 
                    onClick={handleSubmitComment}
                    disabled={!newComment.trim() || commentMutation.isPending}
                    className="text-primary disabled:text-gray-300 transition"
                  >
                    {commentMutation.isPending ? (
                      <div className="animate-spin w-5 h-5 border-2 border-primary border-t-transparent rounded-full"></div>
                    ) : (
                      <Send className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Notification settings sheet */}
      <NotificationSettingsSheet
        isOpen={showNotificationSettings}
        onClose={() => setShowNotificationSettings(false)}
      />

      {/* Click outside handler for menus */}
      {menuOpenPostId && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setMenuOpenPostId(null)}
        />
      )}

      <BottomNav />
    </div>
  );
}
