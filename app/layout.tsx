import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JPEG Image Compressor & Resizer",
  description: "Instantly resize, compress, crop and convert photos - JPG, PNG, HEIC, WEBP formats supported",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-gradient-to-br from-blue-50 to-indigo-100 min-h-screen">
        {children}
      </body>
    </html>
  );
}
