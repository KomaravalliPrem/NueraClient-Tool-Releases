# Translation Implementation Guide

## Current Status
✅ Sidebar - Fully translated
✅ Dashboard - Fully translated  
✅ License & LicenseActivation - Fully translated
✅ Profile - Fully translated
⏳ Settings - Partially translated
⏳ Connections - Needs translation
⏳ Publish - Needs translation
⏳ Subscribe - Needs translation
⏳ Analytics - Needs translation
⏳ Script - Needs translation
⏳ Log - Needs translation
⏳ SerialPort - Needs translation
⏳ AiSuggestions - Needs translation
⏳ Plugins - Needs translation
⏳ About - Needs translation

## How to Add Translations to a Page

### Step 1: Import the useLanguage hook
```javascript
import { useLanguage } from '../contexts/LanguageContext';
```

### Step 2: Use the hook in your component
```javascript
export default function YourPage() {
  const { t } = useLanguage();
  // ... rest of your code
}
```

### Step 3: Replace all hardcoded text with t() function
```javascript
// Before:
<h1>Welcome</h1>
<button>Save</button>

// After:
<h1>{t('welcome')}</h1>
<button>{t('save')}</button>
```

### Step 4: Add translation keys to LanguageContext.jsx
If a key doesn't exist, add it to all three languages in `src/contexts/LanguageContext.jsx`

## Translation Keys Available
See src/contexts/LanguageContext.jsx for the complete list of available translation keys.

## Priority Order for Translation
1. Settings (most used)
2. Connections (critical for setup)
3. Publish & Subscribe (core functionality)
4. Other pages

## Notes
- Always use {t('key')} for dynamic text
- Use t('key') for attributes like placeholder, title
- Keep translation keys descriptive and consistent
- Test language switching after each page update
