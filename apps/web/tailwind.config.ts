import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#1B5FA8',
          'primary-hover': '#164E8B',
          'primary-light': '#EBF3FB',
          accent: '#7CC242',
          'accent-dark': '#5D992D',
          'accent-light': '#F1F9EA',
        },
        surface: '#F4F7FB',
        card: '#FFFFFF',
        ink: {
          primary: '#1A2433',
          secondary: '#4B5B70',
          muted: '#64748B',
        },
        border: {
          DEFAULT: '#E2E8F0',
          strong: '#CBD5E1',
        },
        status: {
          approved: '#1E7B3A',
          'approved-bg': '#ECFDF3',
          'approved-border': '#ABEFC6',
          review: '#B7791F',
          'review-bg': '#FFFAEB',
          'review-border': '#FEDF89',
          rejected: '#B42318',
          'rejected-bg': '#FEF3F2',
          'rejected-border': '#FECDCA',
          submitted: '#2563EB',
          'submitted-bg': '#EFF6FF',
          'submitted-border': '#BFDBFE',
          verified: '#7C3AED',
          'verified-bg': '#F5F3FF',
          'verified-border': '#DDD6FE',
        },
        focus: '#2563EB',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        control: '8px',
        card: '12px',
      },
      maxWidth: {
        content: '1440px',
      },
    },
  },
  plugins: [],
};

export default config;
