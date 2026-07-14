/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#4C8DFF',
        success: '#3FC77A',
        warning: '#FFB800',
        danger: '#FF6B6B',
      },
    },
  },
  plugins: [],
}
