/** Small two-ink illustrations. The surrounding control supplies the name. */
export function PaperArt({ kind }: { kind: "photos" | "files" | "scan" }) {
  return (
    <svg viewBox="0 0 80 72" fill="none" aria-hidden="true" focusable="false">
      {kind === "photos" ? (
        <>
          <path fill="var(--pc-brand)" d="M4 16 55 4l12 48-51 12z" />
          <g transform="rotate(8 44 38)">
            <path
              d="M17 13h54v50H17z"
              fill="var(--pc-white)"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <path fill="currentColor" d="M22 52V41l12-11 13 13 7-7 12 11v5z" />
            <circle fill="var(--pc-brand)" cx="54" cy="26" r="6" />
          </g>
        </>
      ) : kind === "files" ? (
        <>
          <path fill="currentColor" d="M6 15h24l7 7h34v39H6z" />
          <g transform="rotate(9 43 28)">
            <path
              d="M22 6h30l12 12v34H22z"
              fill="var(--pc-white)"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <path d="M52 6v12h12" fill="currentColor" />
            <path d="M29 19h15m-15 7h24" stroke="currentColor" strokeWidth="3" />
          </g>
          <path fill="var(--pc-brand)" d="M6 61l7-29h64l-7 29z" />
          <path stroke="var(--pc-white)" strokeWidth="3" d="M19 40h13" />
        </>
      ) : (
        <>
          <path
            fill="var(--pc-white)"
            stroke="currentColor"
            strokeWidth="2"
            d="M20 8h30l10 10v46H20z"
          />
          <path fill="currentColor" d="M50 8v10h10" />
          <path stroke="currentColor" strokeWidth="2.5" d="M27 21h14m-14 7h26M27 44h26m-26 7h16" />
          <path
            stroke="var(--pc-brand)"
            strokeWidth="3"
            d="M3 36h74M9 18V4h11m40 0h11v14M9 54v14h11m40 0h11V54"
          />
        </>
      )}
    </svg>
  );
}
