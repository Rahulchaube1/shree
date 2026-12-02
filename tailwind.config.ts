import type { Config } from 'tailwindcss';
import type { DefaultColors } from 'tailwindcss/types/generated/colors';

const themeDark = (_colors: DefaultColors) => ({
  50: '#191A1A',
  100: '#202222',
  200: '#2D2F2F',
  300: '#3D4040',
});

const themeLight = (_colors: DefaultColors) => ({
  50: '#FCFCF9',
  100: '#F3F3EE',
  200: '#E5E5DD',
  300: '#D1D1C7',
});

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
        serif: [
          'PP Editorial',
          'var(--font-instrument-serif)',
          'Georgia',
          'serif',
        ],
        mono: [
          'var(--font-jetbrains-mono)',
          'ui-monospace',
          'SFMono-Regular',
          'monospace',
        ],
      },
      borderColor: ({ colors }) => ({
        light: themeLight(colors),
        dark: themeDark(colors),
      }),
      colors: ({ colors }) => {
        const colorsDark = themeDark(colors);
        const colorsLight = themeLight(colors);

        return {
          dark: {
            primary: colorsDark[50],
            secondary: colorsDark[100],
            ...colorsDark,
          },
          light: {
            primary: colorsLight[50],
            secondary: colorsLight[100],
            ...colorsLight,
          },
          pplx: {
            teal: '#20808D',
            'teal-hover': '#196C77',
            cyan: '#20B8CD',
            'cyan-hover': '#1AA3B7',
            ink: '#13343B',
            offwhite: '#ECECE9',
            'muted-dark': '#8D9191',
            'muted-light': '#646868',
          },
        };
      },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
    require('@headlessui/tailwindcss')({ prefix: 'headless' }),
  ],
};
export default config;
