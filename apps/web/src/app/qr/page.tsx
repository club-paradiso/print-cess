import Link from "next/link";

import { translate } from "@print-cess/i18n";
import { Wordmark } from "@print-cess/ui";

import { HomeLanguagePicker } from "@/components/home/home-language-picker";
import { PrintGuideActions } from "@/components/home/print-guide-actions";
import { requestLocale } from "@/lib/request-locale";

export default async function QrScannerPage() {
  const locale = await requestLocale();
  const text = (key: string) => translate(locale, key);

  return (
    <main className="status-page status-page--narrow">
      <header className="home-header">
        <Link href="/" className="app-topbar__home">
          <Wordmark compact />
        </Link>
        <HomeLanguagePicker locale={locale} />
      </header>
      <section>
        <h1 className="drop-visually-hidden">{text("homeScanQrCta")}</h1>
        <PrintGuideActions locale={locale} />
      </section>
    </main>
  );
}
