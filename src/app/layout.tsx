import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AI Story Foundry — 互动叙事工坊',
  description: 'AI 驱动的互动叙事平台。创造你的故事，与朋友一起体验沉浸式角色扮演。',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark" suppressHydrationWarning>
      <body className="antialiased bg-background text-foreground min-h-screen" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
