import type { Config } from 'tailwindcss';
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0F172A', card: '#1E293B', line: '#334155', mut: '#94A3B8',
        emerald: { DEFAULT: '#10B981', dark: '#059669' }, accent: '#8B5CF6',
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
export default config;
