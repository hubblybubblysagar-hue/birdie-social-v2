import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/ui/app-header";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MultiPhotoUpload } from "@/components/ui/multi-photo-upload";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient, getQueryFn } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Profile } from "@shared/schema";

// Form schema for profile setup
const profileSchema = z.object({
  fullName: z.string().min(3, "Full name must be at least 3 characters"),
  age: z.string().min(1, "Age is required").transform(val => {
    const num = Number(val);
    if (isNaN(num)) throw new Error("Age must be a valid number");
    return num;
  }),
  skillLevel: z.string().min(1, "Skill level is required"),
  handicap: z.string().optional().transform(val => {
    if (!val || val === "") return undefined;
    const num = Number(val);
    return isNaN(num) ? undefined : num;
  }),
  occupation: z.string().optional(),
  gender: z.string().min(1, "Gender is required"),
  location: z.string().min(1, "Location is required for matching golfers near you"),
  clubMembership: z.string().optional(),
  preferredCourses: z.array(z.string()).optional(),
  bio: z.string().max(150, "Bio cannot exceed 150 characters").optional(),
  availability: z.array(z.string()).optional(),
  profilePicture: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function OnboardingPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [profilePhotos, setProfilePhotos] = useState<string[]>([]);
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [courseInput, setCourseInput] = useState<string>("");
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string>("");
  const [locationRequestId, setLocationRequestId] = useState<string | null>(null);
  const [dataLoaded, setDataLoaded] = useState(false);
  const formRef = useRef<any>(null);
  const locationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Check if profile already exists
  const { data: existingProfile, isLoading: profileLoading } = useQuery<Profile | null>({
    queryKey: ["/api/profile"],
    queryFn: getQueryFn({ on401: "returnNull", on404: "returnNull" }),
    enabled: !!user,
  });

  // Determine if we're in edit mode (profile already exists)
  const isEditMode = !!existingProfile;

  // Listen for location messages from the mobile app
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'LOCATION_RESPONSE' && event.data.requestId === locationRequestId) {
        // Clear the timeout since we got a response
        if (locationTimeoutRef.current) {
          clearTimeout(locationTimeoutRef.current);
          locationTimeoutRef.current = null;
        }

        setIsLocating(false);
        setLocationRequestId(null);

        if (event.data.error) {
          setLocationError("Failed to get location. Please allow location access and try again.");
        } else if (event.data.locationString) {
          formRef.current?.setValue("location", event.data.locationString);
          setLocationError("");
        } else {
          setLocationError("Could not determine your location. Please enter manually.");
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      // Clear timeout on cleanup
      if (locationTimeoutRef.current) {
        clearTimeout(locationTimeoutRef.current);
        locationTimeoutRef.current = null;
      }
    };
  }, [locationRequestId]);

  // Weekdays for availability selection
  const weekdays = [
    { code: "Mon", label: "Mon" },
    { code: "Tue", label: "Tue" },
    { code: "Wed", label: "Wed" },
    { code: "Thu", label: "Thu" },
    { code: "Fri", label: "Fri" },
    { code: "Sat", label: "Sat" },
    { code: "Sun", label: "Sun" },
  ];

  // Form setup
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: user?.fullName || "",
      age: user?.age?.toString() || "",
      skillLevel: user?.skillLevel || "",
      handicap: user?.handicap?.toString() || "",
      occupation: user?.occupation || "",
      gender: user?.gender || "",
      location: user?.location || "",
      clubMembership: user?.clubMembership || "",
      bio: user?.bio || "",
      preferredCourses: [],
      availability: [],
      profilePicture: user?.profilePicture || "",
    },
  });

  // Store form reference for useEffect
  useEffect(() => {
    formRef.current = form;
  }, [form]);

  // Populate form with existing user and profile data when loaded
  useEffect(() => {
    if (user && !profileLoading && !dataLoaded) {
      // Reset form values with existing user data
      form.reset({
        fullName: user.fullName || "",
        age: user.age?.toString() || "",
        skillLevel: user.skillLevel || "",
        handicap: user.handicap?.toString() || "",
        occupation: user.occupation || "",
        gender: user.gender || "",
        location: user.location || "",
        clubMembership: user.clubMembership || "",
        bio: user.bio || "",
        preferredCourses: [],
        availability: [],
        profilePicture: user.profilePicture || "",
      });

      // Populate profile photos from user data
      if (user.profilePhotos && Array.isArray(user.profilePhotos) && user.profilePhotos.length > 0) {
        setProfilePhotos(user.profilePhotos);
      } else if (user.profilePicture) {
        setProfilePhotos([user.profilePicture]);
      }

      // Populate availability and preferred courses from profile data
      if (existingProfile) {
        if (existingProfile.availability && Array.isArray(existingProfile.availability)) {
          setSelectedDays(existingProfile.availability);
        }
        if (existingProfile.preferredCourses && Array.isArray(existingProfile.preferredCourses)) {
          setSelectedCourses(existingProfile.preferredCourses);
        }
      }

      setDataLoaded(true);
    }
  }, [user, existingProfile, profileLoading, dataLoaded, form]);

  const updateUserMutation = useMutation({
    mutationFn: async (userData: any) => {
      const res = await apiRequest("PUT", "/api/user", userData);
      return res.json();
    },
    onSuccess: () => {
      // Invalidate the user query to refresh user data
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    },
  });

  const saveProfileMutation = useMutation({
    mutationFn: async ({ profileData, profileExists }: { profileData: any; profileExists: boolean }) => {
      // Use PUT if profile exists, POST if it doesn't
      const method = profileExists ? "PUT" : "POST";
      const res = await apiRequest(method, "/api/profile", profileData);
      return res.json();
    },
    onSuccess: () => {
      // Invalidate the profile query so the router knows onboarding is complete
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
    },
  });

  const handleProfileSubmit = async (values: ProfileFormValues) => {
    try {
      // Split the data to avoid payload size issues
      // First update basic user data (excluding photos)
      const basicUserData = {
        fullName: values.fullName,
        age: values.age,
        skillLevel: values.skillLevel,
        handicap: values.handicap,
        occupation: values.occupation,
        gender: values.gender,
        location: values.location,
        clubMembership: values.clubMembership,
        bio: values.bio,
      };

      await updateUserMutation.mutateAsync(basicUserData);

      // Then update photos separately (include even if empty to allow clearing photos)
      const photoUserData = {
        profilePicture: profilePhotos.length > 0 ? profilePhotos[0] : "",
        profilePhotos: profilePhotos,
      };
      await updateUserMutation.mutateAsync(photoUserData);

      // Then create or update the profile based on whether it exists
      const profileData = {
        preferredCourses: selectedCourses,
        availability: selectedDays,
      };

      await saveProfileMutation.mutateAsync({
        profileData,
        profileExists: !!existingProfile
      });

      toast({
        title: isEditMode ? "Profile updated!" : "Profile saved!",
        description: isEditMode 
          ? "Your profile changes have been saved successfully."
          : "Your profile has been set up successfully.",
      });

      // Navigate to profile page if editing, home page if creating
      navigate(isEditMode ? "/profile" : "/");
    } catch (error: any) {
      console.error("Profile setup error:", error);

      // More specific error handling
      let errorMessage = "There was a problem setting up your profile. Please try again.";
      if (error.message?.includes("413")) {
        errorMessage = "Request too large. Please try with fewer or smaller photos.";
      } else if (error.message) {
        errorMessage = error.message;
      }

      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const toggleDay = (day: string) => {
    if (selectedDays.includes(day)) {
      setSelectedDays(selectedDays.filter(d => d !== day));
    } else {
      setSelectedDays([...selectedDays, day]);
    }
  };

  const addCourse = () => {
    if (courseInput.trim() && !selectedCourses.includes(courseInput.trim())) {
      setSelectedCourses([...selectedCourses, courseInput.trim()]);
      setCourseInput("");
    }
  };

  const removeCourse = (course: string) => {
    setSelectedCourses(selectedCourses.filter(c => c !== course));
  };

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    // Prevent form submission on Enter key press
    // Allow Enter to work normally in course input (for adding courses) and bio textarea (for line breaks)
    if (e.key === "Enter") {
      const target = e.target as HTMLElement;
      
      // Check if the target is the course input field (has placeholder "Search for courses")
      const isCourseInput = target.tagName === "INPUT" && 
        (target as HTMLInputElement).placeholder === "Search for courses";
      
      // Check if the target is the bio textarea
      const isBioTextarea = target.tagName === "TEXTAREA";
      
      // Only prevent default if it's NOT the course input or bio textarea
      if (!isCourseInput && !isBioTextarea) {
        e.preventDefault();
      }
    }
  };

  const getLocation = () => {
    setIsLocating(true);
    setLocationError("");

    // Check if we're running in a WebView (mobile app)
    const isWebView = window.ReactNativeWebView !== undefined;

    if (isWebView) {
      // Use WebView messaging to request location from native app
      const requestId = Date.now().toString();
      setLocationRequestId(requestId);

      // Clear any existing timeout
      if (locationTimeoutRef.current) {
        clearTimeout(locationTimeoutRef.current);
      }

      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'GET_LOCATION',
        requestId
      }));

      // Set a timeout in case the native app doesn't respond
      locationTimeoutRef.current = setTimeout(() => {
        if (locationRequestId === requestId) {
          setIsLocating(false);
          setLocationRequestId(null);
          setLocationError("Location request timed out. Please try again.");
        }
        locationTimeoutRef.current = null;
      }, 15000); // 15 second timeout
    } else {
      // Fallback to browser geolocation for web version
      if (!navigator.geolocation) {
        setLocationError("Geolocation is not supported by this browser");
        setIsLocating(false);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const { latitude, longitude } = position.coords;

            // Use OpenStreetMap Nominatim for reverse geocoding (free)
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10&addressdetails=1`
            );

            if (!response.ok) {
              throw new Error('Failed to get location data');
            }

            const data = await response.json();

            // Extract city/state/country information
            const address = data.address;
            const city = address.city || address.town || address.village || address.municipality;
            const state = address.state;
            const country = address.country;

            let locationString = "";
            if (city && state) {
              locationString = `${city}, ${state}`;
            } else if (city) {
              locationString = city;
            } else if (state) {
              locationString = state;
            }

            if (country && locationString) {
              locationString += `, ${country}`;
            } else if (country) {
              locationString = country;
            }

            if (locationString) {
              form.setValue("location", locationString);
              setLocationError("");
            } else {
              setLocationError("Could not determine your location. Please enter manually.");
            }
          } catch (error) {
            console.error('Error getting location:', error);
            setLocationError("Failed to get location. Please enter manually or try again.");
          } finally {
            setIsLocating(false);
          }
        },
        (error) => {
          console.error('Geolocation error:', error);
          let errorMessage = "Failed to get location. ";

          switch (error.code) {
            case error.PERMISSION_DENIED:
              errorMessage += "Please allow location access and try again.";
              break;
            case error.POSITION_UNAVAILABLE:
              errorMessage += "Location information is unavailable.";
              break;
            case error.TIMEOUT:
              errorMessage += "Location request timed out.";
              break;
            default:
              errorMessage += "Please enter your location manually.";
              break;
          }

          setLocationError(errorMessage);
          setIsLocating(false);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000 // 5 minutes
        }
      );
    }
  };

  return (
    <div className="min-h-screen pb-20 pt-16 bg-gray-50">
      <AppHeader title={isEditMode ? "Edit Profile" : "Create Your Profile"} showNotifications={false} />

      <div className="px-5 py-4">
        <div className="mb-6">
          <h2 className="text-2xl font-montserrat font-bold text-primary mb-2">
            {isEditMode ? "Edit Your Profile" : "Create Your Profile"}
          </h2>
          <p className="text-gray-500">
            {isEditMode 
              ? "Update your profile information to help golfers find you" 
              : "Tell us about your golf game to find the perfect partners"}
          </p>
        </div>

        <Form {...form}>
          <form 
            onSubmit={form.handleSubmit(handleProfileSubmit)} 
            onKeyDown={handleFormKeyDown}
            className="space-y-6"
          >
            <MultiPhotoUpload 
              initialImages={profilePhotos}
              onImagesChange={setProfilePhotos}
              maxPhotos={6}
            />

            <div className="space-y-4">
              <FormField
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full Name</FormLabel>
                    <FormControl>
                      <Input placeholder="John Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="age"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Age</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="30" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="skillLevel"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Skill Level</FormLabel>
                      <Select 
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Beginner">Beginner</SelectItem>
                          <SelectItem value="Intermediate">Intermediate</SelectItem>
                          <SelectItem value="Advanced">Advanced</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <FormField
                control={form.control}
                name="handicap"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Handicap (Optional)</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="12.5" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="occupation"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Occupation (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Software Engineer" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Gender</FormLabel>
                    <Select 
                      onValueChange={field.onChange}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select gender" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Location *</FormLabel>
                    <div className="flex gap-2">
                      <FormControl className="flex-1">
                        <Input
                          placeholder="City, State"
                          {...field}
                          disabled={isLocating}
                        />
                      </FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={getLocation}
                        disabled={isLocating}
                        className="shrink-0"
                      >
                        {isLocating ? (
                          <>
                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Locating...
                          </>
                        ) : (
                          <>
                            <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                            </svg>
                            Locate Me
                          </>
                        )}
                      </Button>
                    </div>
                    <FormDescription>
                      Required for finding golfers near you. Click "Locate Me" to auto-detect your city.
                    </FormDescription>
                    {locationError && (
                      <p className="text-sm text-red-600">{locationError}</p>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="clubMembership"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Club Membership (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Pine Valley Golf Club" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="preferredCourses"
                render={() => (
                  <FormItem>
                    <FormLabel>Preferred Courses</FormLabel>
                    <div className="relative">
                      <Input
                        value={courseInput}
                        onChange={(e) => setCourseInput(e.target.value)}
                        placeholder="Search for courses"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCourse();
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-3 text-gray-500"
                        onClick={addCourse}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {selectedCourses.map((course) => (
                        <span
                          key={course}
                          className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm flex items-center"
                        >
                          {course}
                          <button
                            type="button"
                            className="ml-1 text-gray-500"
                            onClick={() => removeCourse(course)}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="bio"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bio</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Tell others about your golf game (max 150 chars)"
                        rows={3}
                        maxLength={150}
                        {...field}
                      />
                    </FormControl>
                    <div className="text-right text-xs text-gray-500 mt-1">
                      {field.value?.length || 0}/150
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="availability"
                render={() => (
                  <FormItem>
                    <FormLabel>Availability</FormLabel>
                    <div className="grid grid-cols-7 gap-1">
                      {weekdays.map((day) => (
                        <div key={day.code} className="text-center">
                          <span className="block text-xs mb-1">{day.label}</span>
                          <button
                            type="button"
                            className={`w-10 h-10 rounded-full border ${
                              selectedDays.includes(day.code)
                                ? "bg-primary text-white border-primary"
                                : "border-gray-400 hover:border-primary"
                            }`}
                            onClick={() => toggleDay(day.code)}
                          ></button>
                        </div>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Button
              type="submit"
              className="w-full py-3 bg-primary text-white rounded-full font-medium shadow-md hover:bg-opacity-90 transition mt-8"
              disabled={updateUserMutation.isPending || saveProfileMutation.isPending}
            >
              {updateUserMutation.isPending || saveProfileMutation.isPending
                ? "Saving..."
                : isEditMode ? "Update Profile" : "Save & Continue"}
            </Button>
          </form>
        </Form>
      </div>
    </div>
  );
}
