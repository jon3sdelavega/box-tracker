import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BOX TRACKER — Registro de PR y RM",
  description: "Gestión de marcas personales y repeticiones máximas del box",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="bg-zinc-950 text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}