/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#07090D',
          900: '#0B0E14',
          850: '#0E121B',
          800: '#111622',
          750: '#151C2B',
          700: '#182032',
          600: '#232D45',
          500: '#32405F',
        },
        hextech: {
          gold: '#C8AA6E',
          goldLight: '#F0E6D2',
          goldDark: '#785A28',
          cyan: '#0AC8B9',
          cyanDark: '#0397AB',
          blue: '#38BDF8',
          red: '#F87171',
          emerald: '#34D399',
          amber: '#FBBF24',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        gold: '0 0 0 1px rgba(200, 170, 110, 0.3), 0 8px 24px -8px rgba(0, 0, 0, 0.7)',
        cyan: '0 0 0 1px rgba(10, 200, 185, 0.35), 0 8px 24px -8px rgba(10, 200, 185, 0.25)',
      },
    },
  },
  plugins: [],
};
