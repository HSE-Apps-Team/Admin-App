/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      // Design tokens from design/mockups/README.md
      colors: {
        royal: "#164998", // header band, primary buttons, links
        navy: "#0B264F", // headings, dark cards
        "real-red": "#D10F2F", // header stripe, the main action, review count
        "red-dark": "#B00D28", // delete and undo text and icons
        page: "#F7F8FA", // page background
        tint: "#EAF1F8", // secondary buttons, avatars, selected items
        ink: "#1B2333", // body text
        muted: "#5B6475", // helper text and meta lines
        field: "#C8CCD3", // input borders
        divider: "#EEF0F3", // row separators
        // Supporting colors used in the mockups
        line: "#E3E6EB",
        soft: "#F5F6F8",
        seg: "#F1F3F6",
        faint: "#94989D",
        slate: "#3C4556",
        "band-text": "#DCE6F5",
        "red-tint": "#FCE8EB",
        "red-line": "#F4C5CD",
        "red-wash": "#FFF5F6",
        "drop-line": "#9DB4D8",
        "drop-bg": "#F6F9FD",
        amber: "#8A5A00",
        "amber-tint": "#FFF4DC",
        green: "#1E6B35",
        "green-tint": "#E6F4EA",
        // Calendar day types (fill / text / border)
        day: {
          "blue-bg": "#DCE7F7",
          "blue-fg": "#164998",
          "blue-bd": "#9DB4D8",
          "gray-bg": "#E6E7EA",
          "gray-fg": "#3C4556",
          "gray-bd": "#B9BDC4",
          "special-bg": "#DDF1E2",
          "special-fg": "#1E6B35",
          "special-bd": "#8FCB9F",
          "off-bg": "#FCE0E5",
          "off-fg": "#B00D28",
          "off-bd": "#EFA3B0",
          "weekend-bg": "#FFFFFF",
          "weekend-fg": "#94989D",
          "weekend-bd": "#E3E6EB",
        },
      },
      fontFamily: {
        sans: ["var(--font-poppins)", "Poppins", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "18px",
        fld: "9px",
      },
      boxShadow: {
        tile: "0 6px 20px rgba(11,38,79,.08)",
        "tile-strong": "0 6px 20px rgba(11,38,79,.12)",
        pop: "0 12px 40px rgba(11,38,79,.25)",
      },
    },
  },
  plugins: [],
};
