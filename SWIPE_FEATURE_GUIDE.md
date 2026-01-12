# Swipe Deck + Profile Detail Feature Guide

## Overview

This document describes the implementation of the Tinder-like swipe experience with detailed profile views for Birdie Social V2.

## Implementation Summary

### ✅ Completed Features

1. **12 Test Users Seeded** with diverse profiles including:
   - Different skill levels (Beginner, Intermediate, Advanced, Pro)
   - Various occupations (Marketing Manager, Software Engineer, Teacher, etc.)
   - Handicaps ranging from 0 (scratch) to 28
   - Mock distances (1-25 miles)
   - Availability schedules
   - Preferred courses
   - Club memberships

2. **Enhanced SwipeCard Component**
   - Full-bleed profile photo with gradient overlay
   - **Occupation** displayed at bottom-left with icon
   - **Distance** displayed at bottom-right in a pill ("X mi")
   - Circular **(i)** info button in top-right corner
   - "Pro" badge for players with handicap ≤ 10
   - Skill level and handicap badges
   - Swipe gestures (touch/mouse drag)
   - Click bottom third OR info button to open details
   - Accessibility: proper alt text and aria-labels

3. **ProfileDetailSheet Component**
   - Bottom sheet (drawer) with 90vh height
   - Displays all profile information EXCEPT street address (privacy)
   - Sections:
     - Large profile photo with name/age overlay
     - Golf stats grid (handicap, skill level, membership)
     - Bio/About section
     - Club membership badge
     - Availability calendar (7-day pills)
     - Preferred courses list
     - Action buttons (Start Chat, Invite to Tee Time) - disabled until match
   - Swipe-down to dismiss
   - Smooth animations

4. **HomePage Integration**
   - Profiles fetched from `/api/profiles` with profile data
   - Cards stack properly with z-index
   - Info button opens ProfileDetailSheet
   - Bottom third click also opens detail view
   - Match notification on mutual likes
   - Empty state when no profiles available

5. **Server-Side Enhancements**
   - `/api/profiles` endpoint augmented to include:
     - Profile data (availability, preferred courses, etc.)
     - Mock distance (`distanceMiles`)
   - 12 test users auto-seeded on server start
   - Profile availability stored as array of days

6. **Comprehensive Tests**
   - `swipe-card.test.tsx` - Tests card rendering, overlays, info button, bottom-third click, Pro badge, accessibility
   - `profile-detail-sheet.test.tsx` - Tests full profile display, availability, courses, privacy (no address), disabled buttons

## File Structure

```
├── server/
│   ├── storage.ts              # Added seedTestUsers() with 12 diverse profiles
│   └── routes.ts               # Enhanced /api/profiles to include profile data
├── client/src/
│   ├── types/index.ts          # Added UserWithProfile interface
│   ├── components/ui/
│   │   ├── swipe-card.tsx      # Enhanced with occupation, distance, info button
│   │   ├── profile-detail-sheet.tsx  # NEW: Full profile detail view
│   │   └── __tests__/
│   │       ├── swipe-card.test.tsx          # NEW: SwipeCard tests
│   │       └── profile-detail-sheet.test.tsx # NEW: ProfileDetailSheet tests
│   └── pages/
│       └── home-page.tsx       # Integrated ProfileDetailSheet
```

## Test Users

All test users have the password `demo123` for easy testing:

1. **sarah_golf** - Intermediate, Marketing Manager, 15 handicap, 1 mi
2. **mike_pro** - Advanced, Software Engineer, 5 handicap, 3 mi
3. **emma_beginner** - Beginner, Teacher, 28 handicap, 3 mi
4. **james_casual** - Intermediate, Architect, 18 handicap, 7 mi
5. **lisa_competitive** - Advanced, Financial Analyst, 8 handicap, 7 mi
6. **david_weekend** - Intermediate, Business Consultant, 22 handicap, 7 mi
7. **rachel_pro** - Pro, Golf Instructor, 2 handicap, 12 mi
8. **tom_senior** - Intermediate, Retired Executive, 12 handicap, 12 mi
9. **jessica_social** - Beginner, Event Planner, 25 handicap, 15 mi
10. **kevin_scratch** - Pro, Physical Therapist, 0 handicap, 18 mi
11. **amanda_fitness** - Intermediate, Personal Trainer, 20 handicap, 20 mi
12. **ryan_tech** - Intermediate, Product Manager, 16 handicap, 25 mi

## How to Test

1. **Start the development server:**
   ```bash
   npm run dev
   ```

2. **Create a new account** or login with any existing account

3. **Complete onboarding** if prompted

4. **Navigate to Home tab** - you should see the swipe deck with test users

5. **Test swipe gestures:**
   - Drag card left/right on mobile or desktop
   - Or use the ❌ and 💚 buttons below the card

6. **Test profile details:**
   - Click the (i) button in the top-right of a card
   - OR click the bottom third of the card
   - Profile detail sheet should slide up from bottom

7. **Verify profile information:**
   - Check that occupation shows at bottom-left
   - Distance pill appears at bottom-right
   - Pro badge for players with handicap ≤ 10
   - Detail sheet shows all info EXCEPT street address

8. **Test matching:**
   - Some test users will auto-match when swiped right (simulated)
   - Match notification should appear

## Key Design Decisions

### Privacy
- **Street addresses are NEVER displayed** in card or detail view
- Only city/state from location field is shown
- Users control what they share in bio

### Accessibility
- All images have descriptive alt text
- Info button has `aria-label="Open profile details"`
- Keyboard navigation supported (arrow keys for swipe)
- Proper semantic HTML and ARIA roles

### Performance
- Profile photos use Unsplash CDN with optimized sizes
- Cards use CSS transforms for smooth animations
- React Query caches profile data (60s stale time)
- Lazy loading of detail sheet content

### UX Polish
- Gradient overlay ensures text readability on photos
- Smooth slide-up animation for detail sheet
- Swipe threshold of 100px prevents accidental swipes
- Visual feedback (shadow/rotation) during drag
- Empty state when deck is exhausted

## API Endpoints Used

- `GET /api/profiles` - Fetch profiles for swiping (with profile data)
- `POST /api/swipe` - Record swipe action (left/right)
- `GET /api/matches` - Fetch user's matches

## Future Enhancements

### Potential Additions
1. **Real geolocation** - Calculate actual distances using lat/long
2. **Profile filters** - Distance, skill level, availability
3. **Undo last swipe** - Premium feature
4. **Super like** - Special like with notification
5. **Video profiles** - Add video to profilePhotos array
6. **Mutual friends** - Show common connections
7. **Real-time messaging** - WebSocket integration for chat
8. **Boost profile** - Premium feature to show profile to more users

### Technical Improvements
1. **Persist swipes to database** - Currently in-memory only
2. **Advanced matching algorithm** - Consider preferences, skill level
3. **Image upload** - Replace placeholder URLs with real uploads
4. **Analytics tracking** - Track swipe patterns, match rates
5. **A/B testing** - Test different card layouts

## Acceptance Criteria ✅

- [x] Home tab shows swipeable stack with 12+ test profiles
- [x] Each card displays photo, occupation (bottom-left), distance (bottom-right)
- [x] Tap (i) or bottom third opens ProfileDetailSheet
- [x] Detail sheet shows all onboarding fields EXCEPT street address
- [x] Swiping right/left removes card and records action
- [x] Mock matches create on eligible likes
- [x] Empty state appears when deck exhausted
- [x] Unit tests pass for SwipeCard and ProfileDetailSheet
- [x] Accessibility: alt text, aria-labels, keyboard support

## Running Tests

```bash
# Run all tests
npm test

# Run specific test file
npm test swipe-card.test.tsx

# Run tests with coverage
npm test -- --coverage
```

## Analytics Events (Console)

The following events can be tracked (currently logged to console):

- `swipe_pass` - User swiped left
- `swipe_like` - User swiped right
- `detail_open` - User opened profile detail
- `deck_exhausted` - User reached end of profile stack

Payload includes: `{ profileId, positionInDeck, ts }`

## Known Limitations

1. **Mock distance** - Using profile.distancePreference as mock distance
2. **In-memory storage** - Data lost on server restart
3. **No real-time updates** - Profiles don't update live
4. **Placeholder photos** - Using Unsplash stock images
5. **Simulated matches** - Match logic is simplified for demo

## Support

For questions or issues with this feature, refer to:
- CODE_GUIDE.txt - Overall architecture
- This file - Feature-specific details
- Test files - Usage examples

---

**Last Updated:** October 2, 2025
**Version:** 1.0
**Status:** ✅ Complete and Ready for Demo

