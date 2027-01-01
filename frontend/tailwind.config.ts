import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: 'var(--faculty-primary)',
          navy: 'var(--faculty-dark)',
          'primary-hover': 'var(--faculty-dark)',
          'primary-light': 'var(--faculty-light)',
          blue: 'var(--faculty-secondary)',
          'blue-hover': 'var(--faculty-dark)',
          'blue-light': 'var(--faculty-light)',
          accent: '#16A36A',
          'accent-dark': '#128455',
          'accent-light': '#ECFDF5',
        },
        surface: 'var(--erp-surface)',
        card: 'var(--erp-card)',
        ink: {
          primary: 'var(--erp-text)',
          secondary: 'var(--erp-text-secondary)',
          muted: 'var(--erp-text-muted)',
        },
        border: {
          DEFAULT: 'var(--erp-border)',
          strong: 'var(--erp-border-strong)',
        },
        status: {
          approved: '#16A36A',
          'approved-text': '#0F6B46',
          'approved-bg': '#ECFDF5',
          'approved-border': '#A7F3D0',
          review: '#E9A23B',
          'review-text': '#92540C',
          'review-bg': '#FFFBEB',
          'review-border': '#FDE68A',
          rejected: '#DC5555',
          'rejected-text': '#B42318',
          'rejected-solid': '#B42318',
          'rejected-hover': '#912018',
          'rejected-bg': '#FEF2F2',
          'rejected-border': '#FECACA',
          submitted: '#1D4ED8',
          'submitted-bg': '#EFF6FF',
          'submitted-border': '#BFDBFE',
          verified: '#163B65',
          'verified-bg': '#EFF5FF',
          'verified-border': '#C7D9F2',
        },
        success: '#16A36A',
        warning: '#E9A23B',
        danger: '#DC5555',
        focus: 'var(--faculty-ring)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        control: '8px',
        card: '12px',
        panel: '16px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(23, 43, 77, 0.04)',
        elevated: '0 4px 12px -2px rgba(23, 43, 77, 0.08), 0 1px 3px 0 rgba(23, 43, 77, 0.04)',
        popover: '0 10px 25px -5px rgba(23, 43, 77, 0.1), 0 4px 10px -4px rgba(23, 43, 77, 0.04)',
      },
      maxWidth: {
        content: '1440px',
      },
    },
  },
  plugins: [],
};

export default config;
