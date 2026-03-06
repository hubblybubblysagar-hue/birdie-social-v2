import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SwipeCard } from '../swipe-card';
import { UserWithProfile } from '@/types';

// Mock the apiRequest
vi.mock('@/lib/queryClient', () => ({
  apiRequest: vi.fn(() => Promise.resolve({
    json: () => Promise.resolve({ swipe: { id: 1 } })
  }))
}));

const mockProfile: UserWithProfile = {
  id: 1,
  username: 'test_user',
  password: 'hashed',
  fullName: 'Sarah Johnson',
  age: 28,
  profilePicture: 'https://example.com/photo.jpg',
  profilePhotos: ['https://example.com/photo.jpg'],
  profileMedia: null,
  bio: 'Weekend golfer who loves the outdoors.',
  handicap: 15,
  skillLevel: 'Intermediate',
  occupation: 'Marketing Manager',
  gender: 'female',
  address: '123 Oak St, San Francisco, CA',
  clubMembership: 'Bay Area Golf Club',
  createdAt: new Date(),
  distanceMiles: 3,
  profile: {
    id: 1,
    userId: 1,
    preferredCourses: ['Pebble Beach'],
    availability: ['Sat', 'Sun'],
    location: 'San Francisco',
    distancePreference: 3
  }
};

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
};

describe('SwipeCard', () => {
  let onSwipeMock: ReturnType<typeof vi.fn>;
  let onInfoClickMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    onSwipeMock = vi.fn();
    onInfoClickMock = vi.fn();
  });

  it('renders profile with photo and overlays', () => {
    render(
      <SwipeCard
        profile={mockProfile}
        onSwipe={onSwipeMock}
        onInfoClick={onInfoClickMock}
        isActive={true}
      />,
      { wrapper: createWrapper() }
    );

    // Check if profile name is displayed
    expect(screen.getByText(/Sarah Johnson/)).toBeInTheDocument();
    
    // Check if occupation is displayed
    expect(screen.getByText('Marketing Manager')).toBeInTheDocument();
    
    // Check if distance is displayed
    expect(screen.getByText('3 mi')).toBeInTheDocument();
    
    // Check if skill level badge is displayed
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
    
    // Check if handicap is displayed
    expect(screen.getByText('15 Handicap')).toBeInTheDocument();
    
    // Check if image has proper alt text
    const img = screen.getByAltText("Sarah Johnson's profile");
    expect(img).toBeInTheDocument();
  });

  it('shows Pro badge for low handicap players', () => {
    const proProfile = { ...mockProfile, handicap: 5 };
    
    render(
      <SwipeCard
        profile={proProfile}
        onSwipe={onSwipeMock}
        onInfoClick={onInfoClickMock}
        isActive={true}
      />,
      { wrapper: createWrapper() }
    );

    expect(screen.getByText('Pro')).toBeInTheDocument();
  });

  it('opens profile detail when info button is clicked', () => {
    render(
      <SwipeCard
        profile={mockProfile}
        onSwipe={onSwipeMock}
        onInfoClick={onInfoClickMock}
        isActive={true}
      />,
      { wrapper: createWrapper() }
    );

    const infoButton = screen.getByLabelText('Open profile details');
    fireEvent.click(infoButton);

    expect(onInfoClickMock).toHaveBeenCalledWith(mockProfile);
  });

  it('opens profile detail when bottom third is clicked', () => {
    render(
      <SwipeCard
        profile={mockProfile}
        onSwipe={onSwipeMock}
        onInfoClick={onInfoClickMock}
        isActive={true}
      />,
      { wrapper: createWrapper() }
    );

    const card = screen.getByText('Marketing Manager').closest('div')?.parentElement;
    
    if (card) {
      // Mock getBoundingClientRect to simulate bottom third click
      card.getBoundingClientRect = vi.fn(() => ({
        top: 0,
        height: 500,
        bottom: 500,
        left: 0,
        right: 400,
        width: 400,
        x: 0,
        y: 0,
        toJSON: () => ({})
      }));

      // Simulate click in bottom third (y = 400, which is > 500 * 0.67 = 335)
      fireEvent.click(card, { clientY: 400 });

      expect(onInfoClickMock).toHaveBeenCalledWith(mockProfile);
    }
  });

  it('does not render address field (privacy)', () => {
    render(
      <SwipeCard
        profile={mockProfile}
        onSwipe={onSwipeMock}
        onInfoClick={onInfoClickMock}
        isActive={true}
      />,
      { wrapper: createWrapper() }
    );

    // Address should not be visible on the card
    expect(screen.queryByText('123 Oak St, San Francisco, CA')).not.toBeInTheDocument();
  });

  it('has proper accessibility attributes', () => {
    render(
      <SwipeCard
        profile={mockProfile}
        onSwipe={onSwipeMock}
        onInfoClick={onInfoClickMock}
        isActive={true}
      />,
      { wrapper: createWrapper() }
    );

    // Check image alt text
    const img = screen.getByAltText("Sarah Johnson's profile");
    expect(img).toBeInTheDocument();

    // Check info button has aria-label
    const infoButton = screen.getByLabelText('Open profile details');
    expect(infoButton).toBeInTheDocument();
  });
});

