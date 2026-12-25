import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Textdrop',
  description: 'Share a text with a link that can expire or stop after a number of views.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          {/* Plain links on purpose: Next's <Link> may load a page in advance, and a paste counts its views. */}
          <a className="brand" href="/">
            Textdrop
          </a>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
