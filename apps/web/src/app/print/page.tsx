import Link from "next/link";

import { translate } from "@print-cess/i18n";
import { Wordmark } from "@print-cess/ui";

import { EnvironmentStatus } from "@/components/home/environment-status";
import { PrintGuideActions } from "@/components/home/print-guide-actions";
import { requestLocale } from "@/lib/request-locale";

export default async function PrintPage() {
  const locale = await requestLocale();
  const text = (key: string) => translate(locale, key);

  return (
    <main className="status-page status-page--narrow">
      <header className="home-header">
        <Wordmark compact />
      </header>
      <section>
        <h1>{text("homePrintTitle")}</h1>
        <PrintGuideActions locale={locale} />
        <nav className="print-tools" aria-label={text("homeMoreTitle")}>
          <Link className="pc-button pc-button--secondary" href="/send">
            {text("dropSendCta")}
          </Link>
          <Link className="pc-button pc-button--secondary" href="/receive">
            {text("homeReceiveCta")}
          </Link>
          <Link className="pc-button pc-button--secondary" href="/scan">
            {text("homeScanCta")}
          </Link>
        </nav>
      </section>
      <EnvironmentStatus locale={locale} />
      <footer className="print-policies" lang="ko" dir="ltr">
        <Link href="/legal/privacy">개인정보 처리방침</Link>
        <Link href="/legal/terms">이용약관</Link>
        <Link href="/legal/security">보안 정책</Link>
        <Link href="/legal/licenses">라이선스·오픈소스 고지</Link>
      </footer>
    </main>
  );
}
