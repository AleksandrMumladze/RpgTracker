export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { bg: '#0a0c12', card: '#131724', line: '#232a3d', mute: '#8a93ad', accent: '#7c5cff', gold: '#fbbf24' },
      keyframes: {
        pop: { '0%': { opacity: 0, transform: 'translateY(14px) scale(.97)' }, '100%': { opacity: 1, transform: 'none' } },
        toast: { '0%': { opacity: 0, transform: 'translateY(-12px) scale(.95)' }, '100%': { opacity: 1, transform: 'none' } },
        glow: { '0%,100%': { boxShadow: '0 0 14px rgba(251,191,36,.30)' }, '50%': { boxShadow: '0 0 30px rgba(251,191,36,.75)' } },
      },
      animation: { pop: 'pop .45s ease-out', toast: 'toast .35s ease-out', glow: 'glow 2s ease-in-out infinite' },
    },
  },
  plugins: [],
}
