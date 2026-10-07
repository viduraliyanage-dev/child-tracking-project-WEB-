import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/auth-provider";

export const metadata: Metadata = { title: "Ilama Preschool", description: "A safe little journey, every day." };
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body><AuthProvider>{children}</AuthProvider></body></html>;
}
