import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProfileDetailSheet } from '../profile-detail-sheet';
import { UserWithProfile } from '@/types';

const mockProfile: UserWithProfile = {
  id: 2,
  username: 'mike_pro',
  password: 'hashed',
  fullName: 'Mike Chen',
  age: 32,
  profilePicture: 'https://example.com/mike.jpg',
  profilePhotos: ['https://example.com/mike.jpg'],
  profileMedia: null,
  bio: 'Former college golfer. Love the competition and improving my game.',
  handicap: 5,
  skillLevel: 'Advanced',
  occupation: 'Software Engineer',
  gender: 'male',
  address: '456 Pine Ave, San Jose, CA',
  clubMembership: 'Silicon Valley Golf Club',
  createdAt: new Date(),
  distanceMiles: 7,
  profile: {
    id: 2,
    userId: 2,
    preferredCourses: ['Pebble Beach Golf Links', 'Augusta National'],
    availability: ['Thu', 'Fri', 'Sat', 'Sun'],
    location: 'San Jose',
    distancePreference: 7
  }
};

describe('ProfileDetailSheet', () => {
  it('displays full profile information', () => {
    render(
      <ProfileDetailSheet
        profile={mockProfile}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    // Check name and age
    expect(screen.getByText(/Mike Chen, 32/)).toBeInTheDocument();
    
    // Check occupation
    expect(screen.getByText('Software Engineer')).toBeInTheDocument();
    
    // Check distance
    expect(screen.getByText('7 mi away')).toBeInTheDocument();
    
    // Check bio
    expect(screen.getByText(/Former college golfer/)).toBeInTheDocument();
    
    // Check club membership
    expect(screen.getByText('Silicon Valley Golf Club')).toBeInTheDocument();
    
    // Check handicap
    expect(screen.getByText('5')).toBeInTheDocument();
    
    // Check skill level
    expect(screen.getByText('Advanced')).toBeInTheDocument();
  });

  it('displays availability days correctly', () => {
    render(
      <ProfileDetailSheet
        profile={mockProfile}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    // Available days should be visible
    expect(screen.getByText('Thu')).toBeInTheDocument();
    expect(screen.getByText('Fri')).toBeInTheDocument();
    expect(screen.getByText('Sat')).toBeInTheDocument();
    expect(screen.getByText('Sun')).toBeInTheDocument();
    
    // Unavailable days (Mon, Tue, Wed) should also be rendered but styled differently
    expect(screen.getByText('Mon')).toBeInTheDocument();
    expect(screen.getByText('Tue')).toBeInTheDocument();
    expect(screen.getByText('Wed')).toBeInTheDocument();
  });

  it('displays preferred courses', () => {
    render(
      <ProfileDetailSheet
        profile={mockProfile}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText('Pebble Beach Golf Links')).toBeInTheDocument();
    expect(screen.getByText('Augusta National')).toBeInTheDocument();
  });

  it('does NOT display street address (privacy)', () => {
    render(
      <ProfileDetailSheet
        profile={mockProfile}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    // The full street address should not be displayed
    expect(screen.queryByText('456 Pine Ave, San Jose, CA')).not.toBeInTheDocument();
    expect(screen.queryByText('456 Pine Ave')).not.toBeInTheDocument();
  });

  it('shows disabled action buttons', () => {
    render(
      <ProfileDetailSheet
        profile={mockProfile}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    const startChatButton = screen.getByText('Start Chat').closest('button');
    const inviteButton = screen.getByText('Invite to Tee Time').closest('button');

    expect(startChatButton).toBeDisabled();
    expect(inviteButton).toBeDisabled();
  });

  it('renders nothing when profile is null', () => {
    const { container } = render(
      <ProfileDetailSheet
        profile={null}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    // Should not render any profile content
    expect(container.firstChild).toBeNull();
  });

  it('shows member badge when club membership exists', () => {
    render(
      <ProfileDetailSheet
        profile={mockProfile}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    // Check for "Member" text in stats grid
    expect(screen.getByText('Member')).toBeInTheDocument();
  });

  it('handles profile without optional fields', () => {
    const minimalProfile: UserWithProfile = {
      ...mockProfile,
      bio: undefined,
      clubMembership: null,
      profile: {
        ...mockProfile.profile!,
        preferredCourses: null,
        availability: null
      }
    };

    render(
      <ProfileDetailSheet
        profile={minimalProfile}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    // Should still render basic info
    expect(screen.getByText(/Mike Chen/)).toBeInTheDocument();
    expect(screen.getByText('Software Engineer')).toBeInTheDocument();
    
    // Bio section should not appear
    expect(screen.queryByText('About')).not.toBeInTheDocument();
  });
});

