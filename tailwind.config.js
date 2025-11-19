// tailwind.config.js
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}"
  ],
  theme: {
    extend: {
      fontFamily: {
        inter: ['Inter', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        slack: {
          primary: "#4A154B",
          topbar: "#5B2C6F",
          hover: "#3E1140",
          accent: "#ECB22E",
          background: "#F8F8FA",
          surface: "#FFFFFF",
          text: "#1D1C1D",
          muted: "#616061",
          border: "#E0E0E0",
        },
        'dark-bg-primary': '#0f172a',
        'dark-bg-secondary': '#1e293b', 
        'dark-bg-tertiary': '#334155',
        'dark-text-primary': '#f1f5f9',
        'dark-text-secondary': '#cbd5e1',
        'dark-text-muted': '#94a3b8',
        'dark-border': '#334155',
        'dark-accent-purple': '#8b5cf6',
        'dark-accent-blue': '#3b82f6',
        'dark-accent-green': '#10b981',
        'dark-accent-red': '#ef4444',
        'dark-accent-yellow': '#f59e0b',
      },
      boxShadow: {
        accent: "0 4px 14px 0 rgba(236, 178, 46, 0.39)",
        'md-hover': "0 4px 6px rgba(0,0,0,0.1)",
        'dark-sm': '0 1px 2px 0 rgba(0, 0, 0, 0.5)',
        'dark-md': '0 4px 6px -1px rgba(0, 0, 0, 0.5)',
        'dark-lg': '0 10px 15px -3px rgba(0, 0, 0, 0.5)',
        'dark-xl': '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
      },
      transitionProperty: {
        width: 'width',
        spacing: 'margin, padding',
      },
    },
  },
  plugins: [],
};
