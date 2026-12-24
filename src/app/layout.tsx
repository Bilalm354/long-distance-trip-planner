import type { Metadata } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  weight: ["600", "700", "800"],
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["500", "600"],
});

export const metadata: Metadata = {
  title: "TwoWay — Long-Distance Meetup Trip Planner",
  description:
    "Compare combined flights, shared hotels, synced airport arrivals, and local food deals from two or more departure airports in one place.",
  openGraph: {
    title: "TwoWay — Long-Distance Meetup Trip Planner",
    description:
      "Rank shared destinations from two airports by combined flights + hotel, synced arrival times, and local food deals.",
    type: "website",
    siteName: "TwoWay",
  },
  twitter: {
    card: "summary_large_image",
    title: "TwoWay — Long-Distance Meetup Trip Planner",
    description:
      "Plan one trip from two airports — exact or flexible dates, synced arrivals, hotels, and food deals.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${bricolage.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("twoway-theme");if(t==="rose"||t==="sky")document.documentElement.dataset.theme=t}catch(e){}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
