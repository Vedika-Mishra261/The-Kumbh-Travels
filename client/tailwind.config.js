/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        saffron: '#E67E22',
        marigold: '#F59E0B',
        navy: '#0F2742',
        cream: '#FBF7F1',
        gold: '#C8A24A',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        body: ['"DM Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px rgba(15, 39, 66, 0.08)',
      },
    },
  },
  plugins: [],
};
