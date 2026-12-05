/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#0B3D2E',
          dark: '#072A20',
          light: '#14624A',
          soft: '#EAF4EF'
        },
        gold: {
          DEFAULT: '#C9A227',
          dark: '#A8861B',
          soft: '#FBF6E3'
        }
      }
    }
  },
  plugins: []
}
