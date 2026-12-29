"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { isPhoneAgent } from "@/lib/phone-entry";
import QRCode from "qrcode";
import type { SupportedLocale } from "@print-cess/i18n";
import { holdScreenAwake } from "@/lib/drop-progress";
import { buildDropLink } from "@/lib/drop-link";
import { hostPhoneInvite, INVITE_SECONDS, PICK_SECONDS } from "@/lib/phone-invite";
import { QR_COLORS } from "@/lib/qr-style";
import { useVisitorLocale } from "@/lib/use-visitor-locale";
import { BatchKioskSimulator } from "./batch-kiosk-simulator";
import { KioskWaitingScreen } from "./kiosk-screens";

const subscribe = () => () => {};
function phone() {
  return (
    isPhoneAgent(navigator.userAgent) ||
    (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 600)
  );
}

export function HomeKiosk(props: {
  initialLocale: SupportedLocale;
  automaticPrinting: boolean;
  sound: boolean;
  forcePrint: boolean;
  phoneHint: boolean;
  printEnabled: boolean;
}) {
  const mobile = useSyncExternalStore(subscribe, phone, () => null);
  if (!props.printEnabled || (!props.forcePrint && (props.phoneHint || mobile)))
    return <PhoneHome initialLocale={props.initialLocale} printEnabled={props.printEnabled} />;
  if (mobile === null)
    return (
      <KioskWaitingScreen
        status="preparing"
        remaining={0}
        lifetime={1}
        services
        locale={props.initialLocale}
      />
    );
  return (
    <BatchKioskSimulator
      services
      initialLocale={props.initialLocale}
      automaticPrinting={props.automaticPrinting}
      sound={props.sound}
    />
  );
}

type InviteState =
  | { kind: "preparing" | "error" | "expired" }
  | { kind: "waiting"; qrUrl: string; qrImage: string }
  | { kind: "connected" };

function PhoneHome({
  initialLocale,
  printEnabled,
}: {
  initialLocale: SupportedLocale;
  printEnabled: boolean;
}) {
  const [locale, setLocale, text] = useVisitorLocale(initialLocale, initialLocale);
  const [generation, setGeneration] = useState(0);
  const [state, setState] = useState<InviteState>({ kind: "preparing" });
  const [remaining, setRemaining] = useState(INVITE_SECONDS);
  const active = state.kind === "waiting" || state.kind === "connected";
  useEffect(() => {
    if (!active) return;
    // Browsers release the screen lock when the page goes into the background.
    let lock: ReturnType<typeof holdScreenAwake> | undefined;
    const update = () => {
      void lock?.then((release) => release());
      lock = document.hidden ? undefined : holdScreenAwake();
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      void lock?.then((release) => release());
    };
  }, [active]);
  const reset = () => {
    setState({ kind: "preparing" });
    setGeneration((n) => n + 1);
  };
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    let until = 0;
    const timer = setInterval(() => {
      if (until) setRemaining(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    }, 500);
    const start = setTimeout(() => {
      void hostPhoneInvite(
        signal,
        async (qrUrl, expires) => {
          until = expires;
          setRemaining(INVITE_SECONDS);
          const qrImage = await QRCode.toDataURL(qrUrl, {
            errorCorrectionLevel: "M",
            margin: 2,
            scale: 12,
            color: QR_COLORS,
          });
          if (!signal.aborted) setState({ kind: "waiting", qrUrl, qrImage });
        },
        (expires) => {
          until = expires;
          setRemaining(PICK_SECONDS);
          setState({ kind: "connected" });
        },
      )
        .finally(() => clearInterval(timer))
        .then((code) => {
          if (signal.aborted) return;
          if (code) window.location.replace(buildDropLink(window.location.origin, code));
          else setState({ kind: "expired" });
        })
        .catch(() => {
          if (!signal.aborted) setState({ kind: "error" });
        });
    }, 0);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      controller.abort();
    };
  }, [generation]);
  return (
    <KioskWaitingScreen
      status={state.kind === "preparing" ? "preparing" : "waiting"}
      session={state.kind === "waiting" ? state : undefined}
      remaining={remaining}
      lifetime={state.kind === "connected" ? PICK_SECONDS : INVITE_SECONDS}
      services
      locale={locale}
      onLocaleChange={setLocale}
      receive={{ kind: state.kind, reset, text, printEnabled }}
    />
  );
}
