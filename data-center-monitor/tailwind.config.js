module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        pindad: {
          navy: "#0F1D56",
          navyDark: "#0A143D",
          blue: "#1E3A8A",
          blueHover: "#172554",
          gold: "#B8922A",
          goldSoft: "#FEF9E7",
          canvas: "#F4F6F9",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
