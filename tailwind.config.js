/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./*.{js,ts,jsx,tsx}",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./electron/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}