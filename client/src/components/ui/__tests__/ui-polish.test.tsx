import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DeckProgress } from '../deck-progress';
import { ActionBar } from '../action-bar';
import { ProfileCard } from '../profile-card';
import { UserWithProfile } from '@/types';

// Mock framer-motion to avoid animation issues in tests
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  useMotionValue: () => ({ get: () => 0, set: vi.fn() }),
  useTransform: () => ({ get: () => 0 }),
}));

describe('DeckProgress', () => {
  it('renders progress bar with correct information', () => {
    render(<DeckProgress total={10} current={3} />);
    
    expect(screen.getByText('4 of 10')).toBeInTheDocument();
    expect(screen.getByText('6 remaining')).toBeInTheDocument();
  });

  it('shows correct percentage', () => {
    const { container } = render(<DeckProgress total={10} current={3} />);
    
    const progressBar = container.querySelector('[role="progressbar"]');
    expect(progressBar).toHaveAttribute('aria-valuenow', '4');
    expect(progressBar).toHaveAttribute('aria-valuemax', '10');
    expect(progressBar).toHaveStyle({ width: '40%' });
  });

  it('does not render when total is 0', () => {
    const { container } = render(<DeckProgress total={0} current={0} />);
    expect(container.firstChild).toBeNull();
  });

  it('shows last card correctly', () => {
    render(<DeckProgress total={5} current={4} />);
    
    expect(screen.getByText('5 of 5')).toBeInTheDocument();
    expect(screen.getByText('0 remaining')).toBeInTheDocument();
  });
});

describe('ActionBar', () => {
  const mockHandlers = {
    onPass: vi.fn(),
    onLike: vi.fn(),
    onSuperLike: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders all action buttons', () => {
    render(<ActionBar {...mockHandlers} />);
    
    expect(screen.getByLabelText(/pass/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/like/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/super like/i)).toBeInTheDocument();
  });

  it('calls onPass when pass button is clicked', () => {
    render(<ActionBar {...mockHandlers} />);
    
    const passButton = screen.getByLabelText(/pass/i);
    fireEvent.click(passButton);
    
    expect(mockHandlers.onPass).toHaveBeenCalledTimes(1);
  });

  it('calls onLike when like button is clicked', () => {
    render(<ActionBar {...mockHandlers} />);
    
    const likeButton = screen.getByLabelText(/like/i);
    fireEvent.click(likeButton);
    
    expect(mockHandlers.onLike).toHaveBeenCalledTimes(1);
  });

  it('calls onSuperLike when super like button is clicked', () => {
    render(<ActionBar {...mockHandlers} />);
    
    const superButton = screen.getByLabelText(/super like/i);
    fireEvent.click(superButton);
    
    expect(mockHandlers.onSuperLike).toHaveBeenCalledTimes(1);
  });

  it('handles keyboard shortcuts - arrow left for pass', () => {
    render(<ActionBar {...mockHandlers} />);
    
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    
    expect(mockHandlers.onPass).toHaveBeenCalledTimes(1);
  });

  it('handles keyboard shortcuts - arrow right for like', () => {
    render(<ActionBar {...mockHandlers} />);
    
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    
    expect(mockHandlers.onLike).toHaveBeenCalledTimes(1);
  });

  it('handles keyboard shortcuts - arrow up for super like', () => {
    render(<ActionBar {...mockHandlers} />);
    
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    
    expect(mockHandlers.onSuperLike).toHaveBeenCalledTimes(1);
  });

  it('disables buttons when disabled prop is true', () => {
    render(<ActionBar {...mockHandlers} disabled={true} />);
    
    const passButton = screen.getByLabelText(/pass/i);
    const likeButton = screen.getByLabelText(/like/i);
    
    expect(passButton).toBeDisabled();
    expect(likeButton).toBeDisabled();
  });

  it('does not respond to keyboard when disabled', () => {
    render(<ActionBar {...mockHandlers} disabled={true} />);
    
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    
    expect(mockHandlers.onPass).not.toHaveBeenCalled();
    expect(mockHandlers.onLike).not.toHaveBeenCalled();
  });

  it('renders without super like button when not provided', () => {
    const { onPass, onLike } = mockHandlers;
    render(<ActionBar onPass={onPass} onLike={onLike} />);
    
    expect(screen.queryByLabelText(/super like/i)).not.toBeInTheDocument();
  });
});

describe('ProfileCard', () => {
  const mockProfile: UserWithProfile = {
    id: 1,
    username: 'testuser',
    email: 'test@test.com',
    fullName: 'John Doe',
    age: 28,
    occupation: 'Software Engineer',
    profilePicture: 'https://example.com/photo.jpg',
    profileMedia: null,
    skillLevel: 'Intermediate',
    handicap: 15,
    clubMembership: 'Pine Valley',
    distanceMiles: 5,
    bio: 'Love playing golf on weekends',
    createdAt: new Date(),
  };

  const mockHandlers = {
    onSwipe: vi.fn(),
    onInfoClick: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders profile information correctly', () => {
    render(
      <ProfileCard
        profile={mockProfile}
        {...mockHandlers}
        isActive={true}
      />
    );
    
    expect(screen.getByText(/John Doe, 28/)).toBeInTheDocument();
    expect(screen.getByText('Software Engineer')).toBeInTheDocument();
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
    expect(screen.getByText('15 Handicap')).toBeInTheDocument();
    expect(screen.getByText('5 mi')).toBeInTheDocument();
  });

  it('shows Pro badge for low handicap players', () => {
    const proProfile = { ...mockProfile, handicap: 8 };
    render(
      <ProfileCard
        profile={proProfile}
        {...mockHandlers}
        isActive={true}
      />
    );
    
    expect(screen.getByText('Pro')).toBeInTheDocument();
  });

  it('does not show Pro badge for high handicap players', () => {
    const highHandicapProfile = { ...mockProfile, handicap: 20 };
    render(
      <ProfileCard
        profile={highHandicapProfile}
        {...mockHandlers}
        isActive={true}
      />
    );
    
    expect(screen.queryByText('Pro')).not.toBeInTheDocument();
  });

  it('renders info button with correct aria-label', () => {
    render(
      <ProfileCard
        profile={mockProfile}
        {...mockHandlers}
        isActive={true}
      />
    );
    
    const infoButton = screen.getByLabelText('Open profile details');
    expect(infoButton).toBeInTheDocument();
  });

  it('calls onInfoClick when info button is clicked', () => {
    render(
      <ProfileCard
        profile={mockProfile}
        {...mockHandlers}
        isActive={true}
      />
    );
    
    const infoButton = screen.getByLabelText('Open profile details');
    fireEvent.click(infoButton);
    
    expect(mockHandlers.onInfoClick).toHaveBeenCalledWith(mockProfile);
  });

  it('renders profile image with correct alt text', () => {
    render(
      <ProfileCard
        profile={mockProfile}
        {...mockHandlers}
        isActive={true}
      />
    );
    
    const image = screen.getByAltText("John Doe's profile");
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute('src', mockProfile.profilePicture);
  });

  it('uses fallback image when profilePicture is not provided', () => {
    const profileWithoutImage = { ...mockProfile, profilePicture: null };
    render(
      <ProfileCard
        profile={profileWithoutImage}
        {...mockHandlers}
        isActive={true}
      />
    );
    
    const image = screen.getByAltText("John Doe's profile");
    expect(image).toHaveAttribute('src', expect.stringContaining('ui-avatars.com'));
  });

  it('displays club membership badge when available', () => {
    render(
      <ProfileCard
        profile={mockProfile}
        {...mockHandlers}
        isActive={true}
      />
    );
    
    expect(screen.getByText('Pine Valley')).toBeInTheDocument();
  });

  it('renders video media and exposes unmute control on active video item', () => {
    const playSpy = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockImplementation(() => Promise.resolve());

    const profileWithVideo: UserWithProfile = {
      ...mockProfile,
      profileMedia: [
        { url: 'https://example.com/first-image.jpg', type: 'image', order: 0 },
        { url: 'https://example.com/swing.mp4', type: 'video', order: 1 },
      ],
      profilePhotos: null,
      profilePicture: null,
    };

    const { container } = render(
      <ProfileCard
        profile={profileWithVideo}
        {...mockHandlers}
        isActive={true}
      />
    );

    const activeCard = container.querySelector('[tabindex="0"]');
    expect(activeCard).toBeTruthy();
    if (!activeCard) {
      playSpy.mockRestore();
      return;
    }

    fireEvent.keyDown(activeCard, { key: 'ArrowRight' });
    expect(screen.getByLabelText('Unmute video')).toBeInTheDocument();
    expect(playSpy).toHaveBeenCalled();
    playSpy.mockRestore();
  });

  it('handles missing optional fields gracefully', () => {
    const minimalProfile: UserWithProfile = {
      id: 2,
      username: 'minimal',
      email: 'minimal@test.com',
      fullName: 'Jane Smith',
      profilePicture: null,
      profileMedia: null,
      createdAt: new Date(),
    };
    
    render(
      <ProfileCard
        profile={minimalProfile}
        {...mockHandlers}
        isActive={true}
      />
    );
    
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(screen.queryByText(/Handicap/)).not.toBeInTheDocument();
    expect(screen.queryByText(/mi/)).not.toBeInTheDocument();
  });

  it('renders LIKE and NOPE labels for drag feedback', () => {
    const { container } = render(
      <ProfileCard
        profile={mockProfile}
        {...mockHandlers}
        isActive={true}
      />
    );
    
    // Labels should exist in DOM (hidden by opacity)
    expect(container.textContent).toContain('LIKE');
    expect(container.textContent).toContain('NOPE');
  });

  it('has higher z-index when active', () => {
    const { container, rerender } = render(
      <ProfileCard
        profile={mockProfile}
        {...mockHandlers}
        isActive={true}
        zIndex={10}
      />
    );
    
    const activeCard = container.firstChild as HTMLElement;
    expect(activeCard).toHaveStyle({ zIndex: '10' });
    
    rerender(
      <ProfileCard
        profile={mockProfile}
        {...mockHandlers}
        isActive={false}
        zIndex={10}
      />
    );
    
    const inactiveCard = container.firstChild as HTMLElement;
    expect(inactiveCard).toHaveStyle({ zIndex: '9' });
  });

  it('only allows dragging when active', () => {
    const { container, rerender } = render(
      <ProfileCard
        profile={mockProfile}
        {...mockHandlers}
        isActive={true}
      />
    );
    
    let card = container.firstChild as HTMLElement;
    expect(card).toHaveStyle({ cursor: 'grab' });
    
    rerender(
      <ProfileCard
        profile={mockProfile}
        {...mockHandlers}
        isActive={false}
      />
    );
    
    card = container.firstChild as HTMLElement;
    expect(card).toHaveStyle({ cursor: 'default' });
  });
});

describe('Integration - Text Hierarchy and Spacing', () => {
  const mockProfile: UserWithProfile = {
    id: 1,
    username: 'testuser',
    email: 'test@test.com',
    fullName: 'John Doe',
    age: 28,
    occupation: 'Senior Golf Instructor at Amazing Golf Academy',
    profilePicture: 'https://example.com/photo.jpg',
    profileMedia: null,
    skillLevel: 'Advanced',
    handicap: 5,
    clubMembership: 'Pine Valley Country Club',
    distanceMiles: 19,
    createdAt: new Date(),
  };

  it('ensures chips wrap properly and do not overlap with distance pill', () => {
    render(
      <ProfileCard
        profile={mockProfile}
        onSwipe={vi.fn()}
        onInfoClick={vi.fn()}
        isActive={true}
      />
    );
    
    // Check all badges are present
    expect(screen.getByText('Advanced')).toBeInTheDocument();
    expect(screen.getByText('5 Handicap')).toBeInTheDocument();
    expect(screen.getByText('Pine Valley Country Club')).toBeInTheDocument();
    expect(screen.getByText('19 mi')).toBeInTheDocument();
  });

  it('maintains proper text hierarchy with name, occupation, and chips', () => {
    const { container } = render(
      <ProfileCard
        profile={mockProfile}
        onSwipe={vi.fn()}
        onInfoClick={vi.fn()}
        isActive={true}
      />
    );
    
    // Name should be larger and more prominent
    const nameElement = screen.getByText(/John Doe, 28/);
    expect(nameElement.className).toContain('text-[22px]');
    expect(nameElement.className).toContain('font-semibold');
    
    // Occupation should be smaller
    const occupationElement = screen.getByText(/Senior Golf Instructor/);
    expect(occupationElement.className).toContain('text-[15px]');
  });
});

describe('Accessibility', () => {
  it('ProfileCard info button has proper ARIA label', () => {
    const mockProfile: UserWithProfile = {
      id: 1,
      username: 'test',
      email: 'test@test.com',
      fullName: 'Test User',
      profileMedia: null,
      createdAt: new Date(),
    };
    
    render(
      <ProfileCard
        profile={mockProfile}
        onSwipe={vi.fn()}
        onInfoClick={vi.fn()}
        isActive={true}
      />
    );
    
    const button = screen.getByLabelText('Open profile details');
    expect(button).toHaveAttribute('aria-label', 'Open profile details');
  });

  it('DeckProgress has proper ARIA attributes', () => {
    const { container } = render(<DeckProgress total={10} current={5} />);
    
    const progressBar = container.querySelector('[role="progressbar"]');
    expect(progressBar).toHaveAttribute('aria-label', 'Profile 6 of 10');
    expect(progressBar).toHaveAttribute('aria-valuenow', '6');
    expect(progressBar).toHaveAttribute('aria-valuemin', '0');
    expect(progressBar).toHaveAttribute('aria-valuemax', '10');
  });

  it('ActionBar buttons have descriptive ARIA labels with keyboard hints', () => {
    render(
      <ActionBar
        onPass={vi.fn()}
        onLike={vi.fn()}
        onSuperLike={vi.fn()}
      />
    );
    
    expect(screen.getByLabelText('Pass (Arrow Left)')).toBeInTheDocument();
    expect(screen.getByLabelText('Like (Arrow Right)')).toBeInTheDocument();
    expect(screen.getByLabelText('Super Like (Arrow Up)')).toBeInTheDocument();
  });
});

