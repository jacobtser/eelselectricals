import type { Metadata } from "next";

/** Staff portal keeps the EELS identity but installs as its own "EELS Team" app. */
export const metadata: Metadata = {
  applicationName: "EELS Team",
  manifest: "/admin-manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "EELS Team",
    statusBarStyle: "black",
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
