import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'LADOUMTEK Admin',
  description: 'Administration LADOUMTEK',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
