import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { User } from '@shared/schema';
import { useLocation } from 'wouter';

interface MatchNotificationProps {
  isOpen: boolean;
  onClose: () => void;
  matchedUser: User | null;
}

export function MatchNotification({ isOpen, onClose, matchedUser }: MatchNotificationProps) {
  const [, navigate] = useLocation();

  if (!matchedUser) return null;

  const handleSendMessage = () => {
    navigate('/matches');
    onClose();
  };

  const handleContinueBrowsing = () => {
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-white rounded-xl p-6 max-w-xs w-full text-center">
        <div className="mb-6 mt-2">
          <div className="w-20 h-20 rounded-full border-4 border-primary overflow-hidden mx-auto">
            <img
              src={matchedUser.profilePicture || `https://ui-avatars.com/api/?name=${matchedUser.fullName}&background=random`}
              alt={`${matchedUser.fullName}'s profile`}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
        
        <DialogTitle className="text-2xl font-montserrat font-bold text-primary mb-2">It's a Match!</DialogTitle>
        <DialogDescription className="text-gray-700 mb-6">
          You and {matchedUser.fullName} have both shown interest in playing together
        </DialogDescription>
        
        <div className="space-y-3">
          <Button 
            onClick={handleSendMessage}
            className="w-full py-3 bg-primary text-white rounded-full font-medium shadow-md hover:bg-opacity-90 transition"
          >
            Send Message
          </Button>
          <Button
            onClick={handleContinueBrowsing}
            variant="outline"
            className="w-full py-3 border border-primary text-primary rounded-full font-medium hover:bg-primary hover:bg-opacity-5 transition"
          >
            Continue Browsing
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
