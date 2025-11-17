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
        sans: ['Inter', 'sans-serif'], // 👈 Added to make Inter the default sans font
      },
      colors: {
        slack: {
          primary: "#4A154B",        // Sidebar / Button background
          topbar: "#5B2C6F",         // Top header
          hover: "#3E1140",          // Hover effect
          accent: "#ECB22E",         // Yellow Slack accent
          background: "#F8F8FA",     // App background
          surface: "#FFFFFF",        // Card/Table backgrounds
          text: "#1D1C1D",           // Default text
          muted: "#616061",          // Subtext
          border: "#E0E0E0",         // Borders
        },
      },
      boxShadow: {
        accent: "0 4px 14px 0 rgba(236, 178, 46, 0.39)", // Optional accent shadow
        'md-hover': "0 4px 6px rgba(0,0,0,0.1)",         // Soft hover elevation
      },
      transitionProperty: {
        width: 'width',
        spacing: 'margin, padding',
      },
    },
  },
  plugins: [],
};
