import { useEffect } from "react";
import { Switch, Route } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import PhoneNumberPage from "@/pages/phone-number-page";
import OnboardingPage from "@/pages/onboarding-page";
import HomePage from "@/pages/home-page";
import MatchesPage from "@/pages/matches-page";
import TeeTimesPage from "@/pages/tee-times-page";
import FeedPage from "@/pages/feed-page";
import ProfilePage from "@/pages/profile-page";
import PremiumPage from "@/pages/premium-page";
import { ProtectedRoute } from "./lib/protected-route";
import { useAuth, AuthProvider } from "./hooks/use-auth";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { queryClient, getQueryFn } from "./lib/queryClient";
import { initializeNotifications } from "@/lib/notifications";
import type { Profile } from "@shared/schema";

function Router() {
  const { user } = useAuth();
  
  // Check if user has completed onboarding by checking for profile
  const { data: profile, isLoading: profileLoading } = useQuery<Profile | null>({
    queryKey: ["/api/profile"],
    queryFn: getQueryFn({ on401: "returnNull", on404: "returnNull" }),
    enabled: !!user, // Only fetch if user is logged in
  });
  
  const hasCompletedOnboarding = !!profile;
  const isPhoneVerified = !!user?.phoneVerifiedAt || user?.phoneVerificationRequired === false;

  // Determine which page to show for the root route
  // Flow: Auth -> Phone Number -> Onboarding -> Home
  const getRootComponent = () => {
    if (hasCompletedOnboarding) {
      return HomePage;
    }
    if (!isPhoneVerified) {
      return PhoneNumberPage;
    }
    return OnboardingPage;
  };

  return (
    <Switch>
      <Route path="/auth" component={AuthPage} />
      <ProtectedRoute path="/phone-number" component={PhoneNumberPage} />
      <ProtectedRoute path="/onboarding" component={OnboardingPage} />
      <ProtectedRoute 
        path="/" 
        component={getRootComponent()} 
      />
      <ProtectedRoute path="/matches" component={MatchesPage} />
      <ProtectedRoute path="/tee-times" component={TeeTimesPage} />
      <ProtectedRoute path="/feed" component={FeedPage} />
      <ProtectedRoute path="/profile" component={ProfilePage} />
      <ProtectedRoute path="/premium" component={PremiumPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  // Initialize notification system on app start
  useEffect(() => {
    const cleanup = initializeNotifications();
    return cleanup;
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
