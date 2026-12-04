/** @type {import('tailwindcss').Config} */

// Neutral colors read from CSS variables (see src/index.css) so the whole UI
// flips between dark and light themes, including hover/focus/opacity variants.
const themed = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;
const neutralScale = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(step => [step, themed(`zinc-${step}`)])
);

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Outfit"', 'serif'],
        sans: ['"Outfit"', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-conic': 'conic-gradient(var(--tw-gradient-stops))',
      },
      colors: {
        white: themed('white'),
        black: themed('black'),
        zinc: neutralScale,
        gray: neutralScale,
        blue: {
          50: '#e6f7f3',
          100: '#cceee6',
          200: '#99ddcd',
          300: '#66ccb3',
          400: '#33bb9a',
          500: '#00B386',
          600: '#009973',
          700: '#007356',
          800: '#004d3a',
          900: '#00261d',
        },
        indigo: {
          50: '#e6f7f3',
          100: '#cceee6',
          200: '#99ddcd',
          300: '#66ccb3',
          400: '#33bb9a',
          500: '#00B386',
          600: '#009973',
          700: '#007356',
          800: '#004d3a',
          900: '#00261d',
        }
      },
    },
  },
  plugins: [],
}
