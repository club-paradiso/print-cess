"use client";

import { useEffect, useState } from "react";
import type { SupportedLocale } from "@print-cess/i18n";
import { readInvite } from "@/lib/phone-entry";
import { joinPhoneInvite, type PhoneLink } from "@/lib/phone-invite";
import { DropShell, useDropLocale } from "./drop-shell";
import { SendFlow } from "./send-flow";

export function InviteSender({ initialLocale }: { initialLocale: SupportedLocale }) {
  const [locale, setLocale, text] = useDropLocale(initialLocale);
  const [link, setLink] = useState<PhoneLink | null>();
  useEffect(() => {
    const controller = new AbortController();
    const start = setTimeout(() => {
      const code = readInvite(window.location.hash);
      history.replaceState(null, "", window.location.pathname);
      if (!code) {
        setLink(null);
        return;
      }
      void joinPhoneInvite(code, controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) setLink(result);
        })
        .catch(() => {
          if (!controller.signal.aborted) setLink(null);
        });
    }, 0);
    return () => {
      clearTimeout(start);
      controller.abort();
    };
  }, []);
  if (link) return <SendFlow initialLocale={locale} carriedLocale={locale} phoneLink={link} />;
  return (
    <DropShell locale={locale} onLocaleChange={setLocale} text={text}>
      <section className="mobile-step mobile-step--single">
        {link === null ? (
          <>
            <h1>
              {locale === "ko" ? "이 QR 코드로 연결할 수 없어요" : "This QR code is unavailable"}
            </h1>
            <p>
              {locale === "ko"
                ? "받는 휴대전화에서 새 QR 코드를 열고 다시 스캔하세요."
                : "Scan a new QR code on the receiving phone."}
            </p>
            <a className="pc-button pc-button--secondary" href="/send">
              {text("dropSendCta")}
            </a>
          </>
        ) : (
          <h1 role="status">{text("dropWaitingPickup")}</h1>
        )}
      </section>
    </DropShell>
  );
}
