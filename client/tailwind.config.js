/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#AD181E',
          dark: '#881217',
          light: '#FCEAEB',
        },
        gold: {
          DEFAULT: '#B9840C',
          dark: '#926607',
          light: '#FDF6E3',
        },
        feather: {
          teal: '#00908A',
          saffron: '#F57C00',
          magenta: '#D81B60',
        },
        ink: {
          DEFAULT: '#1A1614',
          secondary: '#4E4742',
          muted: '#78706A',
        },
        paper: {
          DEFAULT: '#FAF9F6',
          white: '#FFFFFF',
          border: '#E6DFD1',
          subtle: '#F4F1EA',
        },
      },
      fontFamily: {
        hindi: ['"Mukta"', '"Noto Sans Devanagari"', '"Inter"', 'sans-serif'],
        sans: ['"Inter"', '"Mukta"', '"Noto Sans Devanagari"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
