export const metadata = { title: 'Aslan Omni — Web SDK Demo' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body style={{ fontFamily: 'system-ui', maxWidth: 480, margin: '40px auto', padding: 16 }}>{children}</body></html>;
}
