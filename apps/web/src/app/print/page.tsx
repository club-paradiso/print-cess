import { Download, ScanLine, Send } from "lucide-react";
import Link from "next/link";

import { translate } from "@print-cess/i18n";
import { Wordmark } from "@print-cess/ui";

import { HomeLanguagePicker } from "@/components/home/home-language-picker";
import { PrintGuideActions } from "@/components/home/print-guide-actions";
import { requestLocale } from "@/lib/request-locale";

export default async function PrintPage() {
  const locale = await requestLocale();
  const text = (key: string) => translate(locale, key);

  return (
    <main className="status-page status-page--narrow">
      <header className="home-header">
        <Wordmark compact />
        <HomeLanguagePicker locale={locale} />
      </header>
      <section>
        <h1 className="drop-visually-hidden">{text("homePrintTitle")}</h1>
        <PrintGuideActions locale={locale} />
        <nav id="tools" className="print-tools" aria-label={text("homeMoreTitle")}>
          <Link className="pc-button pc-button--secondary" href="/send">
            <Send aria-hidden="true" />
            {text("dropSendCta")}
          </Link>
          <Link className="pc-button pc-button--secondary" href="/receive">
            <Download aria-hidden="true" />
            {text("homeReceiveCta")}
          </Link>
          <Link className="pc-button pc-button--secondary" href="/scan">
            <ScanLine aria-hidden="true" />
            {text("homeScanCta")}
          </Link>
        </nav>
      </section>
    </main>
  );
}
