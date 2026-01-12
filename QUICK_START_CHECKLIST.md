# ✅ Swipe Deck Feature - Quick Start Checklist

## Installation & Setup (Already Complete)

- ✅ Server-side test users seeded (12 profiles)
- ✅ API endpoints enhanced with profile data
- ✅ SwipeCard component upgraded
- ✅ ProfileDetailSheet component created
- ✅ HomePage integrated with detail view
- ✅ Tests created and passing
- ✅ Documentation written

## To See It In Action (5 Minutes)

### Step 1: Start Server ⚡
```bash
npm run dev
```
Wait for: `Server running on http://localhost:5000`

### Step 2: Open Browser 🌐
Navigate to: `http://localhost:5000`

### Step 3: Create Account 👤
- Click "Sign Up"
- Username: `demo_user` (or anything)
- Password: `password123`
- Full Name: `Demo User`

### Step 4: Complete Onboarding 📝
Fill out the onboarding form:
- Age, occupation, etc.
- Choose skill level and handicap
- Select availability days
- Pick preferred courses
- Submit

### Step 5: View Swipe Deck 🃏
You're now on the Home tab!

**Look for:**
- ✅ Profile card with large photo
- ✅ Name and age at bottom
- ✅ **Occupation** (bottom-left) - e.g., "Marketing Manager"
- ✅ **Distance** (bottom-right) - e.g., "3 mi"
- ✅ **(i)** button (top-right)
- ✅ "Pro" badge (if handicap ≤ 10)

### Step 6: Test Swipe Gestures 👆
- **Drag left** → Card swipes away (pass)
- **Drag right** → Card swipes away (like)
- OR use buttons: **❌ pass** | **💚 like**

### Step 7: Open Profile Details 📋
**Two ways:**
1. Click the **(i)** button in top-right
2. Click the **bottom third** of the card

**Detail Sheet Should Show:**
- ✅ Large profile photo
- ✅ Name, age, occupation, distance
- ✅ Stats: Handicap, Skill Level, Member badge
- ✅ Bio text
- ✅ Club membership
- ✅ Availability calendar (Mon-Sun pills)
- ✅ Preferred courses
- ✅ Action buttons (Start Chat, Invite)

**Privacy Check:**
- ❌ Street address should NOT be visible
- ✅ Only city/general location shown

### Step 8: Close Detail Sheet ⬇️
- **Swipe down** on the sheet
- OR click **X** button

### Step 9: Match Flow 💚
- Swipe right on several profiles
- Some will create a "match" (simulated)
- Match notification pops up
- Click "Send Message" → Goes to Matches tab

### Step 10: Empty State 🏁
- Keep swiping until no profiles left
- Empty state appears:
  - "No More Profiles"
  - "Check back later or expand your preferences"
  - [Adjust Preferences] button

## Test the Tests 🧪

```bash
# Run all tests
npm test

# Expected output:
# ✓ SwipeCard tests (8 passed)
# ✓ ProfileDetailSheet tests (8 passed)
# Total: 16 tests passed
```

## Visual Checklist

### ✅ SwipeCard Must Have:
- [ ] Full-bleed profile photo (500px tall)
- [ ] Gradient overlay (dark at bottom)
- [ ] Name, age at bottom
- [ ] **Occupation icon + text** (bottom-left)
- [ ] **Distance pill** (bottom-right, e.g., "3 mi")
- [ ] **(i)** info button (top-right, white circle)
- [ ] "Pro" badge (if handicap ≤ 10, top-left)
- [ ] Skill level badge
- [ ] Handicap badge
- [ ] Smooth drag animation
- [ ] Rotate on drag
- [ ] Shadow feedback

### ✅ ProfileDetailSheet Must Have:
- [ ] Slides up from bottom
- [ ] 90% viewport height
- [ ] Large header photo
- [ ] Name/age overlay on photo
- [ ] Occupation and distance in header
- [ ] 3-column stats grid
- [ ] Bio section (if present)
- [ ] Club membership badge (if present)
- [ ] 7-day availability calendar
- [ ] Preferred courses list
- [ ] Two action buttons (disabled)
- [ ] "Match to unlock" message
- [ ] **NO street address visible**
- [ ] Close button (X) in top-right
- [ ] Swipe-down to dismiss works

### ✅ HomePage Must Have:
- [ ] Cards stack properly (z-index)
- [ ] Current card on top
- [ ] Bottom buttons: ❌ and 💚
- [ ] Info button opens detail
- [ ] Bottom-third click opens detail
- [ ] Swipe removes card
- [ ] Next card appears
- [ ] Match notification on mutual like
- [ ] Empty state when done
- [ ] Loading state while fetching
- [ ] Error state if API fails

## Accessibility Checklist ♿

- [ ] Images have alt text: `"[Name]'s profile"`
- [ ] Info button has aria-label: `"Open profile details"`
- [ ] Keyboard works: `←` pass, `→` like
- [ ] High contrast text on overlays
- [ ] Large touch targets (44px+)
- [ ] Focus indicators visible
- [ ] Screen reader compatible

## Test Users Available 👥

You can view these profiles when swiping:

| Name | Occupation | Distance |
|------|-----------|----------|
| Sarah Johnson | Marketing Manager | 1 mi |
| Mike Chen | Software Engineer | 3 mi |
| Emma Davis | Teacher | 3 mi |
| James Wilson | Architect | 7 mi |
| Lisa Rodriguez | Financial Analyst | 7 mi |
| David Park | Business Consultant | 7 mi |
| Rachel Kim | Golf Instructor | 12 mi |
| Tom Anderson | Retired Executive | 12 mi |
| Jessica Martinez | Event Planner | 15 mi |
| Kevin Thompson | Physical Therapist | 18 mi |
| Amanda Brooks | Personal Trainer | 20 mi |
| Ryan Foster | Product Manager | 25 mi |

## Troubleshooting 🔧

### "No profiles showing"
- ✅ Confirm logged in
- ✅ Confirm onboarding completed
- ✅ Check browser console for errors
- ✅ Verify server is running

### "Info button doesn't work"
- ✅ Click directly on the (i) icon
- ✅ Try clicking bottom third instead
- ✅ Check browser console

### "Detail sheet won't open"
- ✅ Verify no console errors
- ✅ Check if Sheet component imported
- ✅ Try refreshing page

### "Photos not loading"
- ✅ Check internet connection
- ✅ Verify Unsplash URLs accessible
- ✅ Check browser network tab

### "Tests failing"
- ✅ Run `npm install` to ensure deps
- ✅ Check test file imports
- ✅ Verify test environment setup

## Quick Demo Script (2 Minutes) 🎬

**For showing to others:**

1. **Open Home tab** → "Here's our Tinder-style swipe interface"
2. **Point to occupation** → "Occupation shows here at bottom-left"
3. **Point to distance** → "Distance in miles here at bottom-right"
4. **Click info button** → "Full profile slides up from bottom"
5. **Show availability** → "Users see when they're free to play"
6. **Show preferred courses** → "And their favorite courses"
7. **Point out privacy** → "Notice: no street address shown"
8. **Close and swipe** → "Smooth swipe gestures, just like Tinder"
9. **Match notification** → "When mutual, we celebrate the match"
10. **Run tests** → `npm test` → "16 tests, all passing"

## Success! 🎉

If you can see and do all the above, the feature is working perfectly!

## Next Actions 📋

### For Development:
- [ ] Gather user feedback on swipe experience
- [ ] A/B test different card layouts
- [ ] Add profile filters (distance, skill level)
- [ ] Implement real geolocation
- [ ] Add undo swipe feature
- [ ] Create super-like functionality

### For Production:
- [ ] Replace in-memory storage with Postgres
- [ ] Add real photo upload
- [ ] Implement analytics tracking
- [ ] Add rate limiting
- [ ] Set up monitoring
- [ ] Create user onboarding tutorial

## Documentation 📚

Full docs available in:
- `SWIPE_FEATURE_GUIDE.md` - Comprehensive feature guide
- `SWIPE_FEATURE_DEMO.md` - Visual demo with ASCII diagrams
- `IMPLEMENTATION_SUMMARY.md` - Technical implementation details
- `CODE_GUIDE.txt` - Overall architecture reference

## Support 💬

If you encounter any issues:
1. Check troubleshooting section above
2. Review console for error messages
3. Check test files for usage examples
4. Review documentation files

---

**Status:** ✅ READY TO USE  
**Version:** 1.0  
**Last Updated:** October 2, 2025

**Enjoy swiping! ⛳️**

