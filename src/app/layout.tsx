import type { Metadata } from "next";
import { Anuphan, IBM_Plex_Mono } from "next/font/google";
import { ProfileProvider } from "@/lib/profile";
import { DEFAULT_APP_NAME } from "@/lib/app-name";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-anuphan",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${DEFAULT_APP_NAME} — เครื่องมือพนักงานออฟฟิศ`,
  description: "คำนวณโอที ภาษี หารบิล ข้อความ PDF และสำเนาถูกต้อง ทำงานในเบราว์เซอร์โดยไม่มีฐานข้อมูล",
};

// Keep preset hexes in sync with ACCENT_PRESETS in src/lib/accent.ts
const FOUC_SCRIPT = `try{var c=localStorage.getItem("color-scheme");if(c==="light"||c==="dark"){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=c;}var rp=localStorage.getItem("ois:v1:profile");if(rp){var pf=JSON.parse(rp);if(pf&&typeof pf.appName==="string"&&pf.appName!=="ohisasjetmam"&&/^[A-Za-z]{1,25}$/.test(pf.appName)){document.title=pf.appName+" — เครื่องมือพนักงานออฟฟิศ";}}var ra=localStorage.getItem("ois:v1:accent");if(ra){var a=JSON.parse(ra),p={blue:["#1D4ED8","#60A5FA","#1E40AF","#93C5FD","#FFFFFF","#111113","#1D4ED8","#60A5FA"],emerald:["#0F766E","#34D399","#115E59","#6EE7B7","#FFFFFF","#111113","#0F766E","#34D399"],navy:["#3730A3","#818CF8","#312E81","#A5B4FC","#FFFFFF","#111113","#3730A3","#818CF8"],rose:["#BE123C","#FB7185","#9F1239","#FDA4AF","#FFFFFF","#111113","#BE123C","#FB7185"],amber:["#B45309","#FBBF24","#92400E","#FCD34D","#FFFFFF","#111113","#B45309","#FBBF24"]},s=document.documentElement.style;if(a.preset==="custom"&&/^#[0-9a-fA-F]{6}$/.test(a.customHex||"")){var h=a.customHex,r=parseInt(h.slice(1,3),16),g=parseInt(h.slice(3,5),16),b=parseInt(h.slice(5,7),16),l=function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);},lum=0.2126*l(r)+0.7152*l(g)+0.0722*l(b),fg=(1.05/(lum+0.05))>=((lum+0.05)/0.0556)?"#FFFFFF":"#111113",dk="#"+[r,g,b].map(function(v){return Math.round(v*(fg==="#111113"?0.88:0.85)).toString(16).padStart(2,"0");}).join("");s.setProperty("--accent",h);s.setProperty("--cta-bg",h);s.setProperty("--cta-fg",fg);s.setProperty("--cta-hover",dk);s.setProperty("--brand-accent",h);}else if(p[a.preset]){var v=p[a.preset];s.setProperty("--accent","light-dark("+v[0]+","+v[1]+")");s.setProperty("--cta-bg","light-dark("+v[0]+","+v[1]+")");s.setProperty("--cta-fg","light-dark("+v[4]+","+v[5]+")");s.setProperty("--cta-hover","light-dark("+v[2]+","+v[3]+")");s.setProperty("--brand-accent","light-dark("+v[6]+","+v[7]+")");}}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${anuphan.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: FOUC_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-canvas text-ink font-sans antialiased">
        <ProfileProvider>
          <AppShell>{children}</AppShell>
        </ProfileProvider>
      </body>
    </html>
  );
}
