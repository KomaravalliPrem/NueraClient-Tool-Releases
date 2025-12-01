/**
 * Color palette for subscriptions
 * Provides a set of visually distinct colors with light and dark variants
 */

export const COLOR_PALETTE = [
  {
    name: 'Purple',
    light: 'bg-purple-100',
    lightBorder: 'border-purple-400',
    dark: 'bg-purple-900/30',
    darkBorder: 'border-purple-600',
    textLight: 'text-purple-700',
    textDark: 'text-purple-400',
    accentLight: 'text-purple-600',
    accentDark: 'text-purple-400',
    hex: '#8B5CF6'
  },
  {
    name: 'Blue',
    light: 'bg-blue-100',
    lightBorder: 'border-blue-400',
    dark: 'bg-blue-900/30',
    darkBorder: 'border-blue-600',
    textLight: 'text-blue-700',
    textDark: 'text-blue-400',
    accentLight: 'text-blue-600',
    accentDark: 'text-blue-400',
    hex: '#3B82F6'
  },
  {
    name: 'Green',
    light: 'bg-green-100',
    lightBorder: 'border-green-400',
    dark: 'bg-green-900/30',
    darkBorder: 'border-green-600',
    textLight: 'text-green-700',
    textDark: 'text-green-400',
    accentLight: 'text-green-600',
    accentDark: 'text-green-400',
    hex: '#10B981'
  },
  {
    name: 'Rose',
    light: 'bg-rose-100',
    lightBorder: 'border-rose-400',
    dark: 'bg-rose-900/30',
    darkBorder: 'border-rose-600',
    textLight: 'text-rose-700',
    textDark: 'text-rose-400',
    accentLight: 'text-rose-600',
    accentDark: 'text-rose-400',
    hex: '#F43F5E'
  },
  {
    name: 'Amber',
    light: 'bg-amber-100',
    lightBorder: 'border-amber-400',
    dark: 'bg-amber-900/30',
    darkBorder: 'border-amber-600',
    textLight: 'text-amber-700',
    textDark: 'text-amber-400',
    accentLight: 'text-amber-600',
    accentDark: 'text-amber-400',
    hex: '#F59E0B'
  },
  {
    name: 'Teal',
    light: 'bg-teal-100',
    lightBorder: 'border-teal-400',
    dark: 'bg-teal-900/30',
    darkBorder: 'border-teal-600',
    textLight: 'text-teal-700',
    textDark: 'text-teal-400',
    accentLight: 'text-teal-600',
    accentDark: 'text-teal-400',
    hex: '#14B8A6'
  },
  {
    name: 'Indigo',
    light: 'bg-indigo-100',
    lightBorder: 'border-indigo-400',
    dark: 'bg-indigo-900/30',
    darkBorder: 'border-indigo-600',
    textLight: 'text-indigo-700',
    textDark: 'text-indigo-400',
    accentLight: 'text-indigo-600',
    accentDark: 'text-indigo-400',
    hex: '#6366F1'
  },
  {
    name: 'Cyan',
    light: 'bg-cyan-100',
    lightBorder: 'border-cyan-400',
    dark: 'bg-cyan-900/30',
    darkBorder: 'border-cyan-600',
    textLight: 'text-cyan-700',
    textDark: 'text-cyan-400',
    accentLight: 'text-cyan-600',
    accentDark: 'text-cyan-400',
    hex: '#06B6D4'
  },
];

/**
 * Get color by name
 * @param {string} colorName - Name of the color
 * @returns {object} Color object or first color as default
 */
export const getColorByName = (colorName) => {
  return COLOR_PALETTE.find(c => c.name === colorName) || COLOR_PALETTE[0];
};

/**
 * Get a deterministic color based on string hash
 * Useful for assigning consistent colors to similar items
 * @param {string} str - String to hash
 * @returns {object} Color object
 */
export const getColorByHash = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  const index = Math.abs(hash) % COLOR_PALETTE.length;
  return COLOR_PALETTE[index];
};

export default COLOR_PALETTE;
