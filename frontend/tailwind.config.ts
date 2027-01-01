import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#163B65',
          'primary-hover': '#112E50',
          'primary-light': '#EFF5FF',
          blue: '#2563EB',
          'blue-hover': '#1D4ED8',
          'blue-light': '#EFF6FF',
          accent: '#16A36A',
          'accent-dark': '#128455',
          'accent-light': '#ECFDF5',
        },
        surface: '#F5F7FA',
        card: '#FFFFFF',
        ink: {
          primary: '#172B4D',
          secondary: '#718096',
          muted: '#8A96A8',
        },
        border: {
          DEFAULT: '#E7ECF2',
          strong: '#D5DEE8',
        },
        status: {
          approved: '#16A36A',
          'approved-bg': '#ECFDF5',
          'approved-border': '#A7F3D0',
          review: '#E9A23B',
          'review-bg': '#FFFBEB',
          'review-border': '#FDE68A',
          rejected: '#DC5555',
          'rejected-bg': '#FEF2F2',
          'rejected-border': '#FECACA',
          submitted: '#2563EB',
          'submitted-bg': '#EFF6FF',
          'submitted-border': '#BFDBFE',
          verified: '#163B65',
          'verified-bg': '#EFF5FF',
          'verified-border': '#C7D9F2',
        },
        success: '#16A36A',
        warning: '#E9A23B',
        danger: '#DC5555',
        focus: '#2563EB',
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
