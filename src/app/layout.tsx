export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import { Inter, Instrument_Serif, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { cn } from '@/lib/utils';
import Sidebar from '@/components/Sidebar';
import { Toaster } from 'sonner';
import ThemeProvider from '@/components/theme/Provider';
import configManager from '@/lib/config';
import SetupWizard from '@/components/Setup/SetupWizard';
import { ChatProvider } from '@/lib/hooks/useChat';

const inter = Inter({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
  fallback: ['system-ui', 'sans-serif'],
});

const instrumentSerif = Instrument_Serif({
  weight: ['400'],
  style: ['normal', 'italic'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-instrument-serif',
  fallback: ['Georgia', 'serif'],
});

const jetbrainsMono = JetBrains_Mono({
  weight: ['400', '500'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jetbrains-mono',
  fallback: ['monospace'],
});

export const metadata: Metadata = {
  title: 'Qknow — AI Answer & Creation Engine',
  description:
    'Where knowledge begins — verified AI answers, live finance terminal, research spaces, tasks, pages, and AI image & video studio.',
  icons: {
    icon: '/qknow-logo.png',
    apple: '/qknow-logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const setupComplete = configManager.isSetupComplete();
  const configSections = configManager.getUIConfigSections();

  return (
    <html
      className={cn(
        'h-full',
        inter.variable,
        instrumentSerif.variable,
        jetbrainsMono.variable,
      )}
      lang="en"
      suppressHydrationWarning
    >
      <body
        className={cn(
          'h-full antialiased font-sans bg-light-primary dark:bg-dark-primary text-pplx-ink dark:text-pplx-offwhite',
        )}
      >
        <ThemeProvider>
          {setupComplete ? (
            <ChatProvider>
              <Sidebar>{children}</Sidebar>
              <Toaster
                position="bottom-right"
                toastOptions={{
                  unstyled: true,
                  classNames: {
                    toast:
                      'bg-white dark:bg-[#202222] border border-light-200 dark:border-dark-200 text-pplx-ink dark:text-pplx-offwhite rounded-xl px-4 py-3 text-sm shadow-lg shadow-black/10 dark:shadow-black/40 flex flex-row items-center gap-2.5',
                  },
                }}
              />
            </ChatProvider>
          ) : (
            <SetupWizard configSections={configSections} />
          )}
        </ThemeProvider>
      </body>
    </html>
  );
}
