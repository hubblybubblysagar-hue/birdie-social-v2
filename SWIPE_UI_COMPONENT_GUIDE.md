# Swipe UI Components - Visual Guide

## 📦 Component Architecture

```
┌─────────────────────────────────────────────────────────┐
│                      AppHeader                          │
│                    (Fixed Top)                          │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│  HomePage Container (max-w-[440px] mx-auto px-4)       │
│                                                         │
│  ┌───────────────────────────────────────────────────┐ │
│  │           DeckProgress                            │ │
│  │  [███████████░░░░░░░] 7 of 10 • 3 remaining      │ │
│  └───────────────────────────────────────────────────┘ │
│                                                         │
│  ┌───────────────────────────────────────────────────┐ │
│  │                                                   │ │
│  │              ProfileCard Stack                    │ │
│  │                                                   │ │
│  │    ┌─────────────────────────────────┐           │ │
│  │    │  [ⓘ]              [Pro ★]      │           │ │
│  │    │                                 │           │ │
│  │    │                                 │           │ │
│  │    │      Profile Image              │           │ │
│  │    │                                 │           │ │
│  │    │                                 │           │ │
│  │    │  ┌─────LIKE─────┐              │           │ │
│  │    │  └──────────────┘              │           │ │
│  │    │                                 │           │ │
│  │    │    ▓▓▓▓▓ Gradient ▓▓▓▓▓        │           │ │
│  │    │    ▓ John, 28        [5 mi]▓   │           │ │
│  │    │    ▓ Software Engineer     ▓   │           │ │
│  │    │    ▓ [Intermediate] [15 HC]▓   │           │ │
│  │    └─────────────────────────────────┘           │ │
│  │                                                   │ │
│  └───────────────────────────────────────────────────┘ │
│                                                         │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                    ActionBar                            │
│              (Fixed above BottomNav)                    │
│                                                         │
│              ┌───┐   ┌───┐   ┌───┐                     │
│              │ ✗ │   │ ★ │   │ ♥ │                     │
│              └───┘   └───┘   └───┘                     │
│               Pass   Super   Like                       │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                    BottomNav                            │
│            [🏠]  [🔥]  [💬]  [👤]                       │
└─────────────────────────────────────────────────────────┘
       └─ safe-area-inset-bottom ─┘
```

---

## 🎨 Component Breakdown

### 1. DeckProgress
**Location**: Top of card container  
**Purpose**: Show progress through profile deck  

```tsx
<DeckProgress 
  total={10}      // Total profiles
  current={3}     // Current index (0-based)
/>
```

**Visual Elements**:
- Current position text: "4 of 10"
- Remaining count: "6 remaining"
- Progress bar: 40% filled (primary color)

---

### 2. ProfileCard
**Location**: Center of screen, stacked  
**Purpose**: Display profile with swipe interactions  

```tsx
<ProfileCard
  profile={userProfile}
  onSwipe={handleSwipe}
  onInfoClick={openDetail}
  isActive={true}
  zIndex={20}
/>
```

**Layout Layers** (bottom to top):
1. **Base Image**: Profile photo (aspect-ratio 4:5)
2. **Gradient Overlay**: 45% height, bottom-aligned
3. **Info Button**: Top-right (40px circle)
4. **Pro Badge**: Top-left (conditional, handicap ≤ 10)
5. **Content Stack**: Bottom-left
   - Name + Age (22px, semibold)
   - Occupation (15px, normal)
   - Chips row (skill, handicap, membership)
6. **Distance Pill**: Bottom-right
7. **Drag Labels**: LIKE (top-left), NOPE (top-right)

**Interaction Zones**:
```
┌─────────────────────────────────┐
│ [ⓘ]←─ Info button (top 35%)    │
│                                 │
│  ←─ NOPE    Drag area    LIKE ─→│
│                                 │
│  ═══════════════════════        │ ← Gradient starts (55%)
│  Click to open detail (35%)  ─→ │
└─────────────────────────────────┘
```

---

### 3. ActionBar
**Location**: Fixed, above BottomNav  
**Purpose**: Manual swipe controls + keyboard shortcuts  

```tsx
<ActionBar
  onPass={handlePass}
  onLike={handleLike}
  onSuperLike={handleSuperLike}
  disabled={false}
/>
```

**Button Sizes**:
- Pass: 64px × 64px (red X icon)
- Super: 56px × 56px (blue star icon)
- Like: 64px × 64px (primary heart icon)

**Keyboard Shortcuts**:
- `←` Arrow Left → Pass
- `↑` Arrow Up → Super Like
- `→` Arrow Right → Like

**Positioning**:
```css
bottom: calc(64px + env(safe-area-inset-bottom))
z-index: 30
```

---

## 🎭 Component States

### ProfileCard States

#### 1. **Active State**
- `zIndex`: Highest (20)
- `cursor`: grab → grabbing
- Drag enabled
- Keyboard focus: Tab-able

#### 2. **Inactive State**
- `zIndex`: Lower (19, 18, 17...)
- `cursor`: default
- Drag disabled
- Keyboard focus: Disabled

#### 3. **Dragging State**
- Transform: translateX + rotate
- LIKE/NOPE label opacity: 0 → 1
- Shadow: Green/red glow

#### 4. **Exit Animation**
- translateX: ±500px
- opacity: 1 → 0
- duration: 300ms
- onComplete: Remove from stack

---

## 🎨 Design Tokens

### Colors
```css
/* Primary Actions */
--like-color: #10B981 (green-500)
--pass-color: #EF4444 (red-500)
--super-color: #3B82F6 (blue-500)

/* Text on Card */
--text-primary: rgba(255, 255, 255, 1)
--text-secondary: rgba(255, 255, 255, 0.8)

/* Overlays */
--glass-bg: rgba(0, 0, 0, 0.3)
--glass-blur: 12px
```

### Shadows
```css
/* Card Shadow */
box-shadow: 0 16px 40px rgba(0, 0, 0, 0.20);

/* Button Shadow */
box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
hover: 0 8px 12px rgba(0, 0, 0, 0.15);
```

### Spacing
```css
/* Container */
max-width: 440px;
padding: 16px;

/* Card */
border-radius: 20px;
aspect-ratio: 4/5;

/* Safe Areas */
padding-bottom: calc(96px + env(safe-area-inset-bottom));
```

---

## 🔄 Data Flow

```
HomePage
  │
  ├─ Fetch profiles (React Query)
  │   └─ /api/profiles
  │
  ├─ State Management
  │   ├─ currentIndex
  │   ├─ matchedUser
  │   └─ selectedProfile
  │
  ├─ Event Handlers
  │   ├─ handleSwipe(direction, profile)
  │   │   ├─ POST /api/swipe
  │   │   ├─ Check for match
  │   │   └─ Increment currentIndex
  │   │
  │   ├─ handleInfoClick(profile)
  │   │   └─ Open ProfileDetailSheet
  │   │
  │   ├─ handlePass() → handleSwipe('left')
  │   └─ handleLike() → handleSwipe('right')
  │
  └─ Render Components
      ├─ DeckProgress
      ├─ ProfileCard × 3 (stack)
      ├─ ActionBar
      ├─ MatchNotification
      └─ ProfileDetailSheet
```

---

## 📱 Responsive Behavior

### Mobile (< 640px)
- Card width: `calc(100vw - 32px)`
- ActionBar: Touch-optimized (64px buttons)
- Safe area respected on notched devices

### Tablet (640px - 1024px)
- Card width: `440px` (centered)
- Same ActionBar layout
- More padding around container

### Desktop (> 1024px)
- Card width: `440px` (centered)
- Keyboard shortcuts enabled
- Keyboard hint visible
- Hover states enhanced

---

## ♿ Accessibility Features

### Keyboard Navigation
✅ All buttons are focusable  
✅ Focus ring visible on tab  
✅ Arrow keys trigger actions  
✅ Escape closes modals  

### Screen Readers
✅ ARIA labels on all buttons  
✅ Progress bar has proper ARIA attributes  
✅ Image alt text descriptive  
✅ Semantic HTML structure  

### Touch Targets
✅ Minimum 44x44px hit areas  
✅ Sufficient spacing between buttons  
✅ No overlapping interactive elements  

### Visual
✅ High contrast text on cards  
✅ Focus indicators visible  
✅ No reliance on color alone  

---

## 🧪 Testing Checklist

### Visual Tests
- [ ] Cards render correctly
- [ ] Gradient provides enough contrast
- [ ] Text doesn't overflow
- [ ] Chips wrap properly
- [ ] Distance pill doesn't overlap

### Interaction Tests
- [ ] Drag works smoothly
- [ ] Buttons trigger correct actions
- [ ] Keyboard shortcuts work
- [ ] Info button opens detail
- [ ] Bottom click opens detail

### Accessibility Tests
- [ ] Tab navigation works
- [ ] ARIA labels present
- [ ] Focus indicators visible
- [ ] Screen reader friendly

### Responsive Tests
- [ ] Works on mobile (375px)
- [ ] Works on tablet (768px)
- [ ] Works on desktop (1440px)
- [ ] Safe area respected

---

## 🛠️ Customization Examples

### Change Card Border Radius
```tsx
// In profile-card.tsx
<div className="rounded-3xl"> {/* was rounded-2xl */}
```

### Adjust Gradient Intensity
```tsx
// In profile-card.tsx
style={{
  background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.7) 70%, rgba(0,0,0,0.95) 100%)',
}}
```

### Change Swipe Threshold
```tsx
// In profile-card.tsx
const threshold = 150; // was 120
```

### Modify Progress Bar Color
```tsx
// In deck-progress.tsx
<div className="bg-green-500"> {/* was bg-primary */}
```

### Add More Card Stack Depth
```tsx
// In home-page.tsx
{profiles.slice(currentIndex, currentIndex + 5).map(...)} {/* was 3 */}
```

---

## 📈 Performance Optimizations

### Implemented
✅ Only render visible cards (3 max)  
✅ Use `transform` for animations (GPU accelerated)  
✅ Lazy load images  
✅ Memoize expensive calculations  
✅ Debounce keyboard events  

### Future Optimizations
- [ ] Virtual scrolling for large decks
- [ ] Image preloading for next 3 profiles
- [ ] WebP format with fallbacks
- [ ] Service worker caching

---

## 🎯 Component Props Reference

### DeckProgress
| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `total` | number | ✅ | Total number of cards |
| `current` | number | ✅ | Current card index (0-based) |

### ActionBar
| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `onPass` | () => void | ✅ | Pass callback |
| `onLike` | () => void | ✅ | Like callback |
| `onSuperLike` | () => void | ❌ | Super like callback |
| `disabled` | boolean | ❌ | Disable all buttons |

### ProfileCard
| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `profile` | UserWithProfile | ✅ | Profile data |
| `onSwipe` | (dir, profile) => void | ✅ | Swipe callback |
| `onInfoClick` | (profile) => void | ❌ | Info button callback |
| `isActive` | boolean | ✅ | Is this card active? |
| `zIndex` | number | ❌ | Stack order (default: 10) |

---

**Created**: October 4, 2025  
**Version**: 1.0.0  
**Status**: 📘 Documentation Complete

