# Dark Theme Implementation Guide

## Overview
Beautiful dark theme implemented for MQTT application with smooth transitions and consistent styling.

## Color Palette

### Dark Mode Colors
- **Primary Background**: `#0f172a` (slate-900)
- **Secondary Background**: `#1e293b` (slate-800) - Cards/Panels
- **Tertiary Background**: `#334155` (slate-700) - Elevated elements
- **Primary Text**: `#f1f5f9` (slate-100)
- **Secondary Text**: `#cbd5e1` (slate-300)
- **Muted Text**: `#94a3b8` (slate-400)
- **Border**: `#334155` (slate-700)

### Accent Colors
- **Purple**: `#8b5cf6` - Primary actions
- **Blue**: `#3b82f6` - Info/Links
- **Green**: `#10b981` - Success
- **Red**: `#ef4444` - Error/Danger
- **Yellow**: `#f59e0b` - Warning

## Usage in Components

### Basic Dark Mode Classes
```jsx
// Background
className="bg-white dark:bg-dark-bg-secondary"

// Text
className="text-gray-900 dark:text-dark-text-primary"

// Borders
className="border-gray-200 dark:border-dark-border"

// Buttons
className="bg-indigo-600 dark:bg-dark-accent-purple hover:bg-indigo-700 dark:hover:bg-purple-600"
```

### Common Patterns

#### Cards/Sections
```jsx
<div className="bg-white dark:bg-dark-bg-secondary border border-gray-200 dark:border-dark-border shadow-lg dark:shadow-dark-lg rounded-xl p-6">
  {/* Content */}
</div>
```

#### Input Fields
```jsx
<input 
  className="bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary border-gray-300 dark:border-dark-border focus:ring-indigo-500 dark:focus:ring-dark-accent-purple"
/>
```

#### Buttons
```jsx
<button className="bg-indigo-600 dark:bg-dark-accent-purple text-white hover:bg-indigo-700 dark:hover:bg-purple-600 transition">
  Click Me
</button>
```

#### Text
```jsx
<h1 className="text-gray-900 dark:text-dark-text-primary">Title</h1>
<p className="text-gray-600 dark:text-dark-text-secondary">Description</p>
<span className="text-gray-500 dark:text-dark-text-muted">Muted text</span>
```

## Theme Switching

Users can switch themes in:
1. **Profile Page** - Theme selector dropdown
2. **Settings Page** - (if added)

Theme changes are:
- Saved to user settings
- Applied immediately
- Persisted across sessions
- Broadcast to all components

## Implementation Checklist

To add dark mode to a component:

1. ✅ Add `dark:` variants to background colors
2. ✅ Add `dark:` variants to text colors
3. ✅ Add `dark:` variants to border colors
4. ✅ Add `dark:` variants to shadow styles
5. ✅ Add `dark:` variants to hover/focus states
6. ✅ Test all interactive elements
7. ✅ Verify contrast ratios for accessibility

## Example Component

```jsx
export default function MyComponent() {
  return (
    <div className="p-6 bg-gray-50 dark:bg-dark-bg-primary min-h-screen">
      {/* Card */}
      <div className="bg-white dark:bg-dark-bg-secondary border border-gray-200 dark:border-dark-border rounded-xl shadow-lg dark:shadow-dark-lg p-6">
        
        {/* Title */}
        <h2 className="text-2xl font-bold text-gray-900 dark:text-dark-text-primary mb-4">
          My Component
        </h2>
        
        {/* Description */}
        <p className="text-gray-600 dark:text-dark-text-secondary mb-6">
          This is a description with proper dark mode support.
        </p>
        
        {/* Input */}
        <input
          type="text"
          className="w-full px-4 py-2 bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary border border-gray-300 dark:border-dark-border rounded-lg focus:ring-2 focus:ring-indigo-500 dark:focus:ring-dark-accent-purple transition"
          placeholder="Enter text..."
        />
        
        {/* Button */}
        <button className="mt-4 px-6 py-2 bg-indigo-600 dark:bg-dark-accent-purple text-white rounded-lg hover:bg-indigo-700 dark:hover:bg-purple-600 transition shadow-md dark:shadow-dark-md">
          Submit
        </button>
      </div>
    </div>
  );
}
```

## Testing

Test dark mode by:
1. Go to Profile page
2. Change theme to "Dark 🌙"
3. Navigate through all pages
4. Verify all elements are visible and styled correctly
5. Test hover states and interactions
6. Check form inputs and buttons

## Notes

- All transitions are smooth (0.3s ease)
- Shadows are adjusted for dark mode
- Scrollbars are styled for dark mode
- Toast notifications work in both themes
- Modals and overlays are properly styled
