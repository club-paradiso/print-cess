import { headers } from "next/headers";
import { isPhoneAgent } from "@/lib/phone-entry";
import { redirect } from "next/navigation";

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
  if (process.env.NODE_ENV === "production" && !isBrowserKioskEnabled()) redirect("/print");
  const { printing, sound, kiosk } = await searchParams;
  const locale = await requestKioskLocale();
  const request = await headers();
  return (
    <HomeKiosk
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
