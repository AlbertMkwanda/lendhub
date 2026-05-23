/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    // This should point to all your component files
    "./App.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {},
  },
  plugins: [],
}