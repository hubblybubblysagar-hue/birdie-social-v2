import { createContext, ReactNode, useContext, useEffect } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import { User as SelectUser } from "@shared/schema";
import { getQueryFn, apiRequest, queryClient } from "../lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type AuthContextType = {
  user: SelectUser | null;
  isLoading: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<SelectUser, Error, LoginData>;
  logoutMutation: UseMutationResult<void, Error, void>;
  registerMutation: UseMutationResult<SelectUser, Error, RegisterData>;
  sendPhoneCodeMutation: UseMutationResult<{ success: boolean; bypass?: boolean; devCode?: string }, Error, { phoneNumber: string }>;
  verifyPhoneCodeMutation: UseMutationResult<SelectUser, Error, { phoneNumber: string; code: string }>;
};

type LoginData = {
  email: string;
  password: string;
};

type RegisterData = {
  email: string;
  password: string;
  username: string;
  fullName: string;
  confirmPassword?: string;
};

function setSessionToken(accessToken?: string | null) {
  if (typeof window === "undefined") return;
  if (accessToken) {
    localStorage.setItem("birdie_access_token", accessToken);
  } else {
    localStorage.removeItem("birdie_access_token");
  }
  postTokenToNativeBridge(accessToken ?? null);
}

function postTokenToNativeBridge(accessToken: string | null) {
  if (typeof window === "undefined") return;
  const nativeWebView = (window as any).ReactNativeWebView;
  if (!nativeWebView?.postMessage) return;
  nativeWebView.postMessage(
    JSON.stringify({
      type: "WEB_AUTH_TOKEN",
      token: accessToken,
    }),
  );
}

export const AuthContext = createContext<AuthContextType | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const {
    data: user,
    error,
    isLoading,
  } = useQuery<SelectUser | null, Error>({
    queryKey: ["/api/user"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData) => {
      const res = await apiRequest("POST", "/api/auth/login", credentials);
      const payload = await res.json();
      setSessionToken(payload.session?.accessToken);
      return payload.user as SelectUser;
    },
    onSuccess: (user: SelectUser) => {
      queryClient.setQueryData(["/api/user"], user);
      toast({
        title: "Login successful",
        description: `Welcome back, ${user.username}!`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Login failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegisterData) => {
      // Remove confirmPassword before sending to API
      const { confirmPassword, ...credentials } = data;
      await apiRequest("POST", "/api/auth/register", credentials);
      const loginRes = await apiRequest("POST", "/api/auth/login", {
        email: credentials.email,
        password: credentials.password,
      });
      const payload = await loginRes.json();
      setSessionToken(payload.session?.accessToken);
      return payload.user as SelectUser;
    },
    onSuccess: (user: SelectUser) => {
      queryClient.setQueryData(["/api/user"], user);
      toast({
        title: "Registration successful",
        description: "Your account has been created successfully!"
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/auth/logout");
    },
    onSuccess: () => {
      setSessionToken(null);
      queryClient.setQueryData(["/api/user"], null);
      toast({
        title: "Logged out",
        description: "You have been logged out successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Logout failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const sendPhoneCodeMutation = useMutation({
    mutationFn: async (payload: { phoneNumber: string }) => {
      const res = await apiRequest("POST", "/api/auth/phone/send", payload);
      return res.json();
    },
  });

  const verifyPhoneCodeMutation = useMutation({
    mutationFn: async (payload: { phoneNumber: string; code: string }) => {
      const res = await apiRequest("POST", "/api/auth/phone/verify", payload);
      const data = await res.json();
      return data.user as SelectUser;
    },
    onSuccess: (verifiedUser) => {
      queryClient.setQueryData(["/api/user"], verifiedUser);
    },
  });

  useEffect(() => {
    const existingToken = typeof window !== "undefined" ? localStorage.getItem("birdie_access_token") : null;
    postTokenToNativeBridge(existingToken);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        error,
        loginMutation,
        logoutMutation,
        registerMutation,
        sendPhoneCodeMutation,
        verifyPhoneCodeMutation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
