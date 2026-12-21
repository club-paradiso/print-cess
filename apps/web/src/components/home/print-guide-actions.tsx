import Link from "next/link";

import { isRightToLeft, translate, type SupportedLocale } from "@print-cess/i18n";
import { sessionOriginFrom } from "@/lib/print-qr";
import { EnvironmentStatus } from "./environment-status";
import { PrintEntryActions, type PrintEntryLabels } from "./print-entry-actions";

export function PrintGuideActions({ locale }: { locale: SupportedLocale }) {
  const text = (key: string) => translate(locale, key);
  const labels: PrintEntryLabels = {
    scanCta: text("homeScanQrCta"),
    lostCta: text("homeLostCta"),
    lostTitle: text("homeLostTitle"),
    lostSteps: [text("homeLostStep1"), text("homeLostStep2"), text("homeLostStep3")],
    lostHint: text("homeLostHint"),
    beaconCaption: text("homeBeaconCaption"),
    close: text("homeDialogClose"),
    scanTitle: text("qrScanTitle"),
    scanHint: text("qrScanHint"),
    scanStarting: text("qrScanStarting"),
    scanDenied: text("qrScanDenied"),
    scanUnsupported: text("qrScanUnsupported"),
    scanInvalid: text("qrScanInvalid"),
  };

  return (
    <div className="print-guide-actions" lang={locale} dir={isRightToLeft(locale) ? "rtl" : "ltr"}>
      <PrintEntryActions
        labels={labels}
        sessionOrigin={sessionOriginFrom(process.env.PUBLIC_BASE_URL)}
      >
        {locale !== "ko" ? (
          <p className="print-guide-actions__translation">
            {text("homePrintLead")} {text("homePrintLead2")} {text("homePrintStepPickBody")}{" "}
            {text("homePrintStepCollectBody")}
          </p>
        ) : null}
        <EnvironmentStatus locale={locale} />
        <footer className="print-policies" lang="ko" dir="ltr">
          <Link href="/legal/privacy">개인정보 처리방침</Link>
          <Link href="/legal/terms">이용약관</Link>
          <Link href="/legal/security">보안 정책</Link>
          <Link href="/legal/licenses">라이선스·오픈소스 고지</Link>
        </footer>
      </PrintEntryActions>
    </div>
  );
}
