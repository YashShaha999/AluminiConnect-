/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#081021',
          900: '#0b162c',
          800: '#13274d',
          700: '#1b3668',
        },
      },
    },
  },
  plugins: [],
};
