/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#ffffff',
        foreground: '#1f2328',
        // Hairline borders and dividers
        line: '#d1d9e0',
        // Inset surfaces: table headers, input wells, code blocks
        subtle: '#f6f8fa',
        primary: {
          DEFAULT: '#1f2328',
          hover: '#32383f',
        },
        secondary: {
          DEFAULT: '#59636e',
        },
        accent: {
          DEFAULT: '#4b535d',
          hover: '#1f2328',
        },
        neutral: {
          50: '#f6f8fa',
          100: '#eff2f5',
          200: '#e0e6eb',
          300: '#b7c0c9',
          400: '#818b98',
          500: '#59636e',
          600: '#4b535d',
          700: '#3d444d',
          800: '#32383f',
          900: '#1f2328',
          950: '#010409',
        },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Noto Sans', 'Helvetica', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'SF Mono', 'Menlo', 'Consolas', 'Liberation Mono', 'monospace'],
      },
      // Borders define edges; shadows stay nearly invisible except on overlays
      boxShadow: {
        '2xs': 'none',
        'sm': '0 1px 0 rgba(31, 35, 40, 0.06)',
        'subtle': '0 1px 0 rgba(31, 35, 40, 0.04)',
        'subtle-hover': '0 1px 0 rgba(31, 35, 40, 0.08)',
        'modal': '0 8px 24px rgba(31, 35, 40, 0.16)',
      },
      borderRadius: {
        'lg': '6px',
        'xl': '6px',
        '2xl': '8px',
        'pill': '100px',
      }
    },
  },
  plugins: [],
}
