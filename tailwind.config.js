/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      animation: {
        'fade-in': 'fadeIn 0.5s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'bounce-subtle': 'bounceSubtle 0.6s ease-in-out'
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' }
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' }
        },
        bounceSubtle: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.05)' }
        }
      },
      // Только текст (text-*): оттенки 600 и gray-500 на белом и на цветных подложках
      // 50 давали контраст 3,0–4,4 при норме 4,5 (WCAG AA). Фоны и рамки прежние.
      textColor: {
        gray: { 500: '#626c7c' },
        green: { 600: '#15803d' },
        emerald: { 600: '#047857' },
        orange: { 600: '#c2410c' },
        amber: { 600: '#b45309' },
        red: { 600: '#c81e1e' },
        teal: { 600: '#0f766e' },
        cyan: { 600: '#0e7490' },
        yellow: { 600: '#925f06' },
        pink: { 600: '#be185d' }
      },
      screens: {
        'xs': '475px',
      }
    },
  },
  plugins: [],
};
