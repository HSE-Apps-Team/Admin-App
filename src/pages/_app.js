import { Poppins } from "next/font/google";
import { SessionProvider } from "next-auth/react";

import "bootstrap-icons/font/bootstrap-icons.css";
import "@/styles/globals.css";

import { ToastProvider } from "@/src/components/ui/Toast";
import { ConfirmProvider } from "@/src/components/ui/Confirm";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

// Each page renders its own frame (AppShell / ScheduleLayout); /login has none.
export default function App({ Component, pageProps: { session, ...pageProps } }) {
  return (
    <SessionProvider session={session}>
      <div className={`${poppins.variable} font-sans`}>
        <ToastProvider>
          <ConfirmProvider>
            <Component {...pageProps} />
          </ConfirmProvider>
        </ToastProvider>
      </div>
    </SessionProvider>
  );
}
