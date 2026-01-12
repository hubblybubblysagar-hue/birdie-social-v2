# 📸 Multi-Photo Feature - Quick Start

## ✅ What's New?

Users can now:
- Upload **up to 6 photos** (instead of 1)
- **Tap through photos** on swipe cards (like Tinder)
- View all photos in detail sheet
- First photo automatically becomes main profile picture

---

## 🚀 Quick Setup

### 1. Update Database Schema
The schema already includes `profilePhotos` field. If you haven't pushed the schema yet:

```bash
npm run db:push
```

This will add the `profile_photos` column to your database.

### 2. Test It Out

#### For New Users (Onboarding):
1. Go to onboarding page
2. Click "Add Photo" button (grid layout)
3. Select multiple photos (up to 6)
4. Photos appear in grid
5. First photo labeled as "Main"
6. Can remove individual photos
7. Submit form → photos saved

#### For Existing Profiles:
Photos will work automatically! 
- Old profiles with single photo: Still work
- New profiles with multiple photos: Get carousel

---

## 🎮 User Instructions

### Swipe Card Navigation
```
┌────────────────────────┐
│ ═══════════════        │ ← Photo indicators (only if multiple photos)
│                        │
│  ← Tap    Tap →        │ ← Tap zones
│   Prev     Next        │
│                        │
│  John, 28       5 mi   │
└────────────────────────┘
```

**How to navigate photos:**
1. **Tap LEFT side** of card (left 40%) → Previous photo
2. **Tap RIGHT side** of card (right 60%) → Next photo
3. **Tap CENTER** → Opens detail view

### Detail Sheet Navigation
- **Mobile**: Tap left/right to navigate
- **Desktop**: Click arrow buttons or tap left/right
- Photo indicators show current photo

---

## 📁 Files Changed

### New Files
✅ `client/src/components/ui/multi-photo-upload.tsx`

### Modified Files
✅ `client/src/pages/onboarding-page.tsx`  
✅ `client/src/components/ui/profile-card.tsx`  
✅ `client/src/components/ui/profile-detail-sheet.tsx`  
✅ `client/src/types/index.ts`

### Documentation
📚 `MULTI_PHOTO_FEATURE_GUIDE.md` - Full implementation guide  
📚 `MULTI_PHOTO_QUICK_START.md` - This file

---

## 🔧 Key Features

| Feature | Description | Status |
|---------|-------------|--------|
| Multi-photo upload | Upload up to 6 photos in onboarding | ✅ Done |
| Grid layout | 3-column grid with add/remove buttons | ✅ Done |
| Main photo label | First photo marked as "Main" | ✅ Done |
| Swipe card carousel | Tap left/right to navigate photos | ✅ Done |
| Photo indicators | Progress bars showing current photo | ✅ Done |
| Detail sheet carousel | View all photos in detail sheet | ✅ Done |
| Smooth transitions | Framer Motion animations | ✅ Done |
| Backward compatibility | Works with old single-photo profiles | ✅ Done |
| Fallback to avatar | Shows avatar if no photos | ✅ Done |

---

## 🎯 Testing Checklist

Quick tests to run:

- [ ] **Upload photos**: Go to onboarding, add 3-6 photos
- [ ] **Remove photo**: Click X button on any photo
- [ ] **Save profile**: Submit form with photos
- [ ] **View on swipe card**: See first photo
- [ ] **Tap navigation**: Tap left/right on card to see other photos
- [ ] **Photo indicators**: White bars at top show current photo
- [ ] **Detail sheet**: Click info button, see all photos
- [ ] **Detail navigation**: Tap or use arrows to navigate

---

## 🐛 Troubleshooting

### Photos not showing after upload?
1. Check browser console for errors
2. Verify photos are Base64 encoded
3. Check `profilePhotos` array in network tab

### Tap navigation not working?
1. Ensure card is **active** (only active cards allow navigation)
2. Check you're tapping in the tap zones (left 40% or right 60%)
3. Make sure profile has multiple photos

### Database error?
Run database migration:
```bash
npm run db:push
```

---

## 💡 Tips

1. **Upload at least 3 photos** for best user experience
2. **First photo should show your face** (becomes main profile picture)
3. **Use variety** - different poses, settings, activities
4. **Keep images < 2MB** for better performance
5. **Use portrait orientation** for best results (3:4 aspect ratio)

---

## 🎨 Customization

### Change max photos
```tsx
<MultiPhotoUpload 
  maxPhotos={9}  // Default is 6
  // ...
/>
```

### Adjust tap zones
In `profile-card.tsx`, change the percentages:
```tsx
if (clickX < cardWidth * 0.3) { /* left zone */ }
if (clickX > cardWidth * 0.7) { /* right zone */ }
```

### Change indicator colors
In `profile-card.tsx`:
```tsx
backgroundColor: index === currentPhotoIndex 
  ? '#10B981'  // Green when active
  : 'rgba(255, 255, 255, 0.3)'
```

---

## 📊 Data Structure

### Before (Single Photo)
```json
{
  "profilePicture": "photo1.jpg"
}
```

### After (Multiple Photos)
```json
{
  "profilePicture": "photo1.jpg",       // First photo (backward compatible)
  "profilePhotos": [                     // All photos
    "photo1.jpg",
    "photo2.jpg",
    "photo3.jpg"
  ]
}
```

---

## 🚀 What's Next?

Future enhancements you could add:

1. **Drag-to-reorder** photos in upload grid
2. **Video support** (upload short videos)
3. **Photo cropping** before upload
4. **Swipe gesture** instead of tap (alternative navigation)
5. **Image compression** (reduce file sizes automatically)
6. **Photo filters** or editing
7. **Photo verification** (ensure photos meet guidelines)

---

## 📞 Support

For more details, see:
- **Full Guide**: `MULTI_PHOTO_FEATURE_GUIDE.md`
- **Component API**: Detailed props and usage
- **Examples**: Code snippets for common use cases

---

**Version**: 1.0.0  
**Status**: ✅ Ready to Use  
**Last Updated**: October 6, 2025

