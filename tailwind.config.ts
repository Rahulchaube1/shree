import typography from '@tailwindcss/typography';
import headless from '@headlessui/tailwindcss';
import type { Config } from 'tailwindcss';
import type { DefaultColors } from 'tailwindcss/types/generated/colors';

const themeDark = (_colors: DefaultColors) => ({
  50: '#212121',
  100: '#303030',
  200: '#424242',
  300: '#626262',
});

const themeLight = (_colors: DefaultColors) => ({
  50: '#ffffff',
  100: '#f5f5f5',
  200: '#dedede',
  300: '#bdbdbd',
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
        sans: ['var(--eq-sans)'], serif: ['var(--eq-serif)'], mono: ['var(--eq-mono)'],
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
            teal: '#242424',
            'teal-hover': '#111111',
            cyan: '#e8e8e8',
            'cyan-hover': '#ececec',
            ink: '#171717',
            offwhite: '#f4f4f4',
            'muted-dark': '#b4b4b4',
            'muted-light': '#676767',
          },
        };
      },
    },
  },
  plugins: [
    typography,
    headless({ prefix: 'headless' }),
  ],
};
export default config;
