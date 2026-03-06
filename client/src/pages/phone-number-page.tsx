import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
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
import { useAuth } from "@/hooks/use-auth";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import birdieLogoUrl from "@/assets/birdie-logo.svg";

// Phone number validation schema
const phoneSchema = z.object({
  phoneNumber: z
    .string()
    .min(10, "Phone number must be at least 10 digits")
    .max(15, "Phone number cannot exceed 15 digits")
    .regex(/^[\d\s\-\+\(\)]+$/, "Please enter a valid phone number"),
  code: z
    .string()
    .optional()
    .refine((value) => !value || value.length === 6, "Enter the 6-digit code"),
});

type PhoneFormValues = z.infer<typeof phoneSchema>;

// Format phone number as user types
function formatPhoneNumber(value: string): string {
  // Remove all non-digit characters except +
  const cleaned = value.replace(/[^\d+]/g, "");
  
  // If starts with +, keep international format
  if (cleaned.startsWith("+")) {
    return cleaned;
  }
  
  // US format: (XXX) XXX-XXXX
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length <= 3) {
    return digits;
  } else if (digits.length <= 6) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  } else {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  }
}

// Clean phone number for storage
function cleanPhoneNumber(value: string): string {
  return value.replace(/[^\d+]/g, "");
}

export default function PhoneNumberPage() {
  const { user, sendPhoneCodeMutation, verifyPhoneCodeMutation } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [codeSent, setCodeSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);

  const form = useForm<PhoneFormValues>({
    resolver: zodResolver(phoneSchema),
    defaultValues: {
      phoneNumber: user?.phoneNumber || "",
      code: "",
    },
  });

  const handleSendCode = async (values: PhoneFormValues) => {
    setIsSubmitting(true);
    try {
      const cleanedPhone = cleanPhoneNumber(values.phoneNumber);
      const result = await sendPhoneCodeMutation.mutateAsync({ phoneNumber: cleanedPhone });
      setDevCodeHint(result.devCode ?? null);
      setCodeSent(true);
      toast({
        title: "Verification code sent",
        description: "Check your SMS and enter the 6-digit code.",
      });
    } catch (error: any) {
      console.error("Phone code send error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to send code. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyCode = async (values: PhoneFormValues) => {
    setIsSubmitting(true);
    try {
      const cleanedPhone = cleanPhoneNumber(values.phoneNumber);
      await verifyPhoneCodeMutation.mutateAsync({
        phoneNumber: cleanedPhone,
        code: values.code || "",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({
        title: "Phone verified",
        description: "You can now continue with onboarding.",
      });
      navigate("/onboarding");
    } catch (error: any) {
      toast({
        title: "Verification failed",
        description: error.message || "Invalid or expired code.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSubmit = async (values: PhoneFormValues) => {
    if (codeSent) {
      await handleVerifyCode(values);
      return;
    }
    await handleSendCode(values);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Left column - Form */}
      <div className="flex-1 flex flex-col justify-center px-6 py-12 lg:px-8 bg-white">
        <div className="sm:mx-auto sm:w-full sm:max-w-sm">
          <div className="flex justify-center relative">
            {/* Curved text container */}
            <div className="absolute inset-0 flex items-center justify-center">
              {/* Birdie Social curved text */}
              <svg width="280" height="360" viewBox="0 0 280 360" className="absolute">
                <defs>
                  <path id="curve" d="M 20,200 A 120,120 0 1,1 260,200" />
                </defs>
                <text fontSize="48" fontWeight="bold" fill="hsl(138, 51%, 25%)" textAnchor="middle">
                  <textPath href="#curve" startOffset="50%">
                    Birdie Social
                  </textPath>
                </text>
              </svg>
            </div>

            {/* Logo */}
            <img
              src={birdieLogoUrl}
              alt="Birdie Social Logo"
              className="h-32 w-32 relative z-10"
            />
          </div>
          <h2 className="mt-4 text-center text-2xl font-bold leading-9 tracking-tight text-gray-900">
            Add your phone number
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            We'll use this to keep your account secure and for future login options
          </p>
        </div>

        <div className="mt-10 sm:mx-auto sm:w-full sm:max-w-sm">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="phoneNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone Number</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <svg
                            className="h-5 w-5 text-gray-400"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                            />
                          </svg>
                        </div>
                        <Input
                          type="tel"
                          placeholder="(555) 123-4567"
                          autoComplete="tel"
                          className="pl-10"
                          {...field}
                          onChange={(e) => {
                            const formatted = formatPhoneNumber(e.target.value);
                            field.onChange(formatted);
                          }}
                        />
                      </div>
                    </FormControl>
                    <FormDescription>
                      Enter your mobile phone number. We send a verification code before account access.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {codeSent && (
                <>
                  <FormField
                    control={form.control}
                    name="code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Verification Code</FormLabel>
                        <FormControl>
                          <Input
                            type="text"
                            placeholder="123456"
                            maxLength={6}
                            autoComplete="one-time-code"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>Enter the 6-digit code from SMS.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {devCodeHint && (
                    <p className="text-xs text-muted-foreground">
                      Dev mode test code: <span className="font-semibold">{devCodeHint}</span>
                    </p>
                  )}
                </>
              )}

              <Button
                type="submit"
                className="w-full py-6 bg-primary text-white rounded-full font-medium shadow-md hover:bg-opacity-90 transition"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Working..." : codeSent ? "Verify and continue" : "Send verification code"}
              </Button>
            </form>
          </Form>

        </div>
      </div>

      {/* Right column - Description (desktop only) */}
      <div className="hidden md:flex md:flex-1 bg-primary text-white p-10 flex-col justify-center">
        <div className="max-w-md mx-auto">
          <img
            src={birdieLogoUrl}
            alt="Birdie Social Logo"
            className="h-16 w-16 mb-6"
          />
          <h2 className="text-3xl font-bold mb-4">Why we need your phone</h2>
          <p className="text-lg mb-6">
            Your phone number helps us keep your account secure and enables quick sign-in options.
          </p>
          <div className="space-y-4">
            <div className="flex items-start">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6 mr-2 flex-shrink-0"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              <p>Quick and secure account recovery</p>
            </div>
            <div className="flex items-start">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6 mr-2 flex-shrink-0"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              <p>Two-factor authentication for extra security</p>
            </div>
            <div className="flex items-start">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6 mr-2 flex-shrink-0"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              <p>SMS login option coming soon</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

