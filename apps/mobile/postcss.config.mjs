// Expo's Metro runs PostCSS on CSS imports; Tailwind v4 compiles global.css,
// then react-native-css (NativeWind) turns the result into native styles.
export default {
  plugins: { '@tailwindcss/postcss': {} },
};
