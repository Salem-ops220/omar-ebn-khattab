/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        siraj: {
          emerald: '#0B4B3A',
          'emerald-light': '#176B57',
          'emerald-dark': '#073529',
          gold: '#C49B43',
          'gold-light': '#F4ECDA',
          'gold-dark': '#9E792C',
          cream: '#F8F6EE',
          sage: '#E7EDE3',
          'sage-dark': '#CFDBCA',
          text: '#1E3029',
          muted: '#64736B',
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', '"Cairo"', 'system-ui', 'sans-serif'],
        heading: ['"IBM Plex Sans Arabic"', '"Cairo"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 30px -6px rgba(11, 75, 58, 0.08)',
        card: '0 4px 20px -4px rgba(11, 75, 58, 0.06)',
        gold: '0 6px 24px -4px rgba(196, 155, 67, 0.25)',
      },
    },
  },
  plugins: [],
};
