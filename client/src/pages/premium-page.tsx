import { useState } from 'react';
import { AppHeader } from '@/components/ui/app-header';
import { BottomNav } from '@/components/ui/bottom-nav';
import { NotificationSettingsSheet } from '@/components/ui/notification-settings-sheet';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { usePremium } from '@/hooks/use-premium';
import { Crown, Zap, Eye, Infinity, SlidersHorizontal } from 'lucide-react';

export default function PremiumPage() {
  const { toast } = useToast();
  const [selectedPlan, setSelectedPlan] = useState<'annual' | 'monthly'>('annual');
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);
  const { isPremium, premium, activatePremiumMutation } = usePremium();
  
  const handleGetPremium = async () => {
    if (isPremium) {
      toast({
        title: "Premium subscription",
        description: "Your Premium access is already active.",
      });
      return;
    }

    try {
      await activatePremiumMutation.mutateAsync(selectedPlan);
      toast({
        title: "Premium activated",
        description: "Your Premium access is now active on your account.",
      });
    } catch {
      toast({
        title: "Activation failed",
        description: "We couldn't activate Premium right now. Please try again.",
      });
    }
  };

  const handleNotificationsClick = () => {
    setShowNotificationSettings(true);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <AppHeader title="Premium Membership" onNotificationsClick={handleNotificationsClick} />
      
      <div className="pt-20 pb-20">
        {/* Premium Header */}
        <div className="h-48 bg-gradient-to-r from-yellow-500 to-yellow-400 flex flex-col items-center justify-center text-white px-4">
          <div className="text-center">
            <Crown className="h-10 w-10 mb-3 mx-auto" />
            <h2 className="text-2xl font-montserrat font-bold mb-1">Birdie Premium</h2>
            <p>Elevate your golf social experience</p>
          </div>
        </div>
        
        <div className="p-4">
          {/* Premium Benefits */}
          <Card className="mb-6">
            <CardContent className="pt-6">
              <div className="border-b border-gray-200 pb-4 mb-4">
                <h3 className="font-montserrat font-bold text-lg mb-1">Premium Benefits</h3>
                <p className="text-sm text-gray-500">Unlock the full Birdie Social experience</p>
              </div>
              
              <div className="space-y-4">
                <div className="flex items-start">
                  <div className="mr-3 bg-yellow-500 text-white rounded-full w-8 h-8 flex items-center justify-center">
                    <Infinity className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="font-medium mb-1">Unlimited Swipes</h4>
                    <p className="text-sm text-gray-500">Free members get 10 swipes per day. Premium members swipe without limits.</p>
                  </div>
                </div>

                <div className="flex items-start">
                  <div className="mr-3 bg-yellow-500 text-white rounded-full w-8 h-8 flex items-center justify-center">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="font-medium mb-1">Instant Connections</h4>
                    <p className="text-sm text-gray-500">Get 10 SuperSwipes per month to instantly connect with golfers you're interested in</p>
                  </div>
                </div>
                
                <div className="flex items-start">
                  <div className="mr-3 bg-yellow-500 text-white rounded-full w-8 h-8 flex items-center justify-center">
                    <Eye className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="font-medium mb-1">See Who's Interested</h4>
                    <p className="text-sm text-gray-500">View all players who have already swiped right on your profile</p>
                  </div>
                </div>
                
                <div className="flex items-start">
                  <div className="mr-3 bg-yellow-500 text-white rounded-full w-8 h-8 flex items-center justify-center">
                    <SlidersHorizontal className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="font-medium mb-1">Advanced Filters</h4>
                    <p className="text-sm text-gray-500">Filter matches by city, skill, gender, and occupation to find the right fit faster</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Plan Selection */}
          <Card className="mb-6">
            <CardContent className="pt-6">
              <h3 className="font-montserrat font-bold mb-3">Choose Your Plan</h3>
              
              <div className="space-y-3">
                <div 
                  className={`border-2 ${
                    selectedPlan === 'annual' ? 'border-yellow-500' : 'border-gray-400'
                  } rounded-lg p-3 relative`}
                >
                  <div className="absolute -top-3 -right-1 bg-yellow-500 text-white text-xs px-3 py-1 rounded-full">
                    Best Value
                  </div>
                  <div className="flex items-center">
                    <div className="mr-3">
                      <input 
                        type="radio" 
                        id="plan-annual" 
                        name="plan" 
                        className="w-5 h-5" 
                        checked={selectedPlan === 'annual'}
                        onChange={() => setSelectedPlan('annual')}
                      />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="plan-annual" className="font-medium">Annual</label>
                      <p className="text-sm text-gray-500">$99.99 per year (save 40%)</p>
                    </div>
                  </div>
                </div>
                
                <div 
                  className={`border ${
                    selectedPlan === 'monthly' ? 'border-yellow-500 border-2' : 'border-gray-400'
                  } rounded-lg p-3`}
                >
                  <div className="flex items-center">
                    <div className="mr-3">
                      <input 
                        type="radio" 
                        id="plan-monthly" 
                        name="plan" 
                        className="w-5 h-5" 
                        checked={selectedPlan === 'monthly'}
                        onChange={() => setSelectedPlan('monthly')}
                      />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="plan-monthly" className="font-medium">Monthly</label>
                      <p className="text-sm text-gray-500">$12.99 per month</p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Button
            onClick={handleGetPremium}
            disabled={activatePremiumMutation.isPending}
            className="w-full py-3 bg-yellow-500 text-white rounded-full font-medium shadow-md hover:bg-yellow-600 transition mb-4"
          >
            {activatePremiumMutation.isPending ? 'Activating...' : isPremium ? 'Premium Active' : 'Get Premium'}
          </Button>

          {isPremium && premium?.premiumExpiresAt && (
            <p className="text-xs text-center text-gray-500 mb-2">
              Active until {new Date(premium.premiumExpiresAt).toLocaleDateString()}
            </p>
          )}
          
          <p className="text-xs text-center text-gray-500">
            By continuing, you agree to our Terms of Service and authorize recurring charges to your payment method until canceled.
          </p>
        </div>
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
