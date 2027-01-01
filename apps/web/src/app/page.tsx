import { headers } from "next/headers";
import { isPhoneAgent } from "@/lib/phone-entry";

import { HomeKiosk } from "@/components/kiosk/home-kiosk";
import { isBrowserKioskEnabled } from "@/server/demo";
import { requestKioskLocale } from "@/lib/request-locale";

export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<{
    kiosk?: string | string[];
    printing?: string | string[];
    sound?: string | string[];
  }>;
}) {
  const printEnabled = process.env.NODE_ENV !== "production" || isBrowserKioskEnabled();
  const { printing, sound, kiosk } = await searchParams;
  const locale = await requestKioskLocale();
  const request = await headers();
  return (
    <HomeKiosk
      printEnabled={printEnabled}
      phoneHint={
        isPhoneAgent(request.get("user-agent") ?? "") || request.get("sec-ch-ua-mobile") === "?1"
      }
      automaticPrinting={printing === "auto"}
      sound={sound !== "off"}
      forcePrint={kiosk === "1" || printing === "auto"}
      initialLocale={locale}
    />
  );
}
