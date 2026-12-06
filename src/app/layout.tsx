import type { Metadata } from 'next';
import { headers } from 'next/headers';
import './globals.css';
import './search-workspace.css';
import Sidebar from '@/components/Sidebar';
import { Toaster } from 'sonner';
import ThemeProvider from '@/components/theme/Provider';
import { ChatProvider } from '@/lib/hooks/useChat';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Qknows',
  description:
    'Research with cited answers, track markets, and turn your findings into pages and media in Qknows.',
  icons: { icon: '/brand/icon-192.png', apple: '/brand/icon-192.png' },
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const request = await headers();
  const account = request.get('x-qknow-account');
  const name = decodeURIComponent(request.get('x-qknow-name') || '');
  return (
    <html
      className="h-full dark"
      lang="en"
      suppressHydrationWarning
      data-account={account || undefined}
    >
      <head>
        <link rel="stylesheet" href="/brand/everestq.css" />
      </head>
      <body className="h-full antialiased font-sans bg-light-primary dark:bg-dark-primary text-pplx-ink dark:text-pplx-offwhite">
        <ThemeProvider>
          {account ? (
            <ChatProvider key={account}>
              <Sidebar name={name}>{children}</Sidebar>
              <Toaster
                position="bottom-right"
                toastOptions={{ className: 'q-toast' }}
              />
            </ChatProvider>
          ) : (
            children
          )}
        </ThemeProvider>
      </body>
    </html>
  );
}
