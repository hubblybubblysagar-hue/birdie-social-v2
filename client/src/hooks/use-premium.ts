import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

export interface PremiumStatusResponse {
  isPremium: boolean;
  premiumPlan: "monthly" | "annual" | null;
  premiumActivatedAt: string | null;
  premiumExpiresAt: string | null;
  swipeAllowance: {
    allowed: boolean;
    isPremium: boolean;
    remaining: number | null;
    usedToday: number;
    dailyLimit: number | null;
  };
}

export function usePremium() {
  const premiumQuery = useQuery<PremiumStatusResponse>({
    queryKey: ["/api/premium/status"],
  });

  const activatePremiumMutation = useMutation({
    mutationFn: async (plan: "monthly" | "annual") => {
      const res = await apiRequest("POST", "/api/premium/activate", { plan });
      return (await res.json()) as PremiumStatusResponse;
    },
    onSuccess: (premium) => {
      queryClient.setQueryData(["/api/premium/status"], premium);
      queryClient.invalidateQueries({ queryKey: ["/api/premium/status"] });
    },
  });

  return {
    ...premiumQuery,
    premium: premiumQuery.data,
    isPremium: premiumQuery.data?.isPremium ?? false,
    swipeAllowance: premiumQuery.data?.swipeAllowance,
    activatePremiumMutation,
  };
}
