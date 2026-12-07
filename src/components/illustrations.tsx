/** Flat drawings in the brand colours. */
const TEAL = "#1F7A72", MINT = "#ACDAD5", CORAL = "#E4775C", SAND = "#E9C9A1", INK = "#1F2A2E", SKIN = "#8C5A3C", PALE = "#EDF7F6";

function Box({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="4" fill={SAND} />
      <rect x={x + w / 2 - 6} y={y} width="12" height={h * 0.4} fill="#D3A875" />
      <line x1={x} y1={y + 8} x2={x + w} y2={y + 8} stroke="#D3A875" strokeWidth="3" />
    </g>
  );
}

function Person({ x, shirt, flip }: { x: number; shirt: string; flip?: boolean }) {
  return (
    <g transform={`translate(${x} 0)${flip ? " scale(-1 1)" : ""}`}>
      <rect x="-17" y="170" width="12" height="62" rx="6" fill={INK} />
      <rect x="5" y="170" width="12" height="62" rx="6" fill={INK} />
      <rect x="-24" y="100" width="48" height="80" rx="20" fill={shirt} />
      <circle cx="0" cy="74" r="22" fill={SKIN} />
      <path d="M-22 74a22 22 0 0 1 44 0q-10-12-22-10t-22 10z" fill={INK} />
      <path d="M14 118q28 18 48 14" stroke={SKIN} strokeWidth="11" strokeLinecap="round" fill="none" />
    </g>
  );
}

function Chair({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill={CORAL}>
      <rect x="0" y="0" width="8" height="54" rx="3" />
      <rect x="0" y="0" width="38" height="10" rx="4" />
      <rect x="0" y="28" width="44" height="10" rx="4" />
      <rect x="36" y="34" width="8" height="42" rx="3" />
      <rect x="0" y="48" width="8" height="28" rx="3" />
    </g>
  );
}

export function HeroArt({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 420 260" role="img" aria-label={label} className="w-full">
      <ellipse cx="210" cy="140" rx="200" ry="112" fill={PALE} />
      <circle cx="350" cy="50" r="22" fill="#F6C667" />
      <rect x="20" y="232" width="380" height="6" rx="3" fill={MINT} />
      <Box x={28} y={176} w={70} h={56} />
      <Box x={40} y={128} w={52} h={48} />
      <Box x={330} y={186} w={62} h={46} />
      <Person x={145} shirt={TEAL} />
      <Chair x={190} y={110} />
      <Person x={290} shirt={CORAL} flip />
      <g transform="translate(360 150)">
        <path d="M10 36q-24-18-8-34 12 8 8 34 2-26 20-28 8 20-20 28z" fill={TEAL} />
        <path d="M-2 36h24l-4 -0 -3 0z M0 34h20l-3 2H3z" fill={CORAL} />
      </g>
    </svg>
  );
}

export type ArtName = "calendar" | "camera" | "choose" | "map" | "hand" | "chat" | "boxes" | "search" | "lost";

export function Art({ name, label, className = "h-32" }: { name: ArtName; label?: string; className?: string }) {
  const content: Record<ArtName, React.ReactNode> = {
    calendar: (<>
      <rect x="45" y="30" width="110" height="95" rx="12" fill="#fff" stroke={TEAL} strokeWidth="5" />
      <rect x="45" y="30" width="110" height="28" rx="12" fill={TEAL} />
      <circle cx="75" cy="30" r="7" fill={INK} /><circle cx="125" cy="30" r="7" fill={INK} />
      <path d="M100 68c-13 0-23 10-23 22 0 17 23 30 23 30s23-13 23-30c0-12-10-22-23-22z" fill={CORAL} />
      <circle cx="100" cy="90" r="8" fill="#fff" />
    </>),
    camera: (<>
      <rect x="40" y="45" width="120" height="80" rx="14" fill={TEAL} /><rect x="72" y="32" width="50" height="22" rx="7" fill={TEAL} />
      <circle cx="100" cy="85" r="28" fill="#fff" /><circle cx="100" cy="85" r="17" fill={MINT} />
      <g transform="translate(135 95) rotate(-12)"><rect width="52" height="28" rx="6" fill={CORAL} /><circle cx="10" cy="14" r="4" fill="#fff" /><rect x="20" y="11" width="24" height="6" rx="3" fill="#fff" /></g>
    </>),
    choose: (<>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(30 ${25 + i * 38})`}>
          <rect width="140" height="30" rx="10" fill={i === 0 ? MINT : "#fff"} stroke={TEAL} strokeWidth="3" />
          <circle cx="18" cy="15" r="9" fill={i === 0 ? CORAL : SAND} /><rect x="36" y="11" width="60" height="8" rx="4" fill={INK} opacity=".6" />
          {i === 0 && <path d="M108 15l7 7 13-14" stroke={TEAL} strokeWidth="5" fill="none" strokeLinecap="round" />}
        </g>
      ))}
    </>),
    map: (<>
      <path d="M30 40l45-15 50 15 45-15v90l-45 15-50-15-45 15z" fill="#fff" stroke={TEAL} strokeWidth="5" strokeLinejoin="round" />
      <path d="M75 25v90M125 40v90" stroke={MINT} strokeWidth="4" />
      <circle cx="62" cy="75" r="9" fill={CORAL} /><circle cx="110" cy="62" r="9" fill={CORAL} /><circle cx="148" cy="88" r="9" fill={TEAL} />
    </>),
    hand: (<>
      <circle cx="100" cy="75" r="55" fill={MINT} />
      <path d="M100 108S66 88 66 66c0-11 8-19 18-19 7 0 13 4 16 10 3-6 9-10 16-10 10 0 18 8 18 19 0 22-34 42-34 42z" fill={CORAL} />
    </>),
    chat: (<>
      <path d="M30 35h95a12 12 0 0 1 12 12v32a12 12 0 0 1-12 12H65l-24 18v-18H30a12 12 0 0 1-12-12V47a12 12 0 0 1 12-12z" fill={TEAL} />
      <path d="M96 70h72a12 12 0 0 1 12 12v24a12 12 0 0 1-12 12h-6v16l-20-16H96a12 12 0 0 1-12-12V82a12 12 0 0 1 12-12z" fill={CORAL} />
      <circle cx="55" cy="63" r="6" fill="#fff" /><circle cx="78" cy="63" r="6" fill="#fff" /><circle cx="101" cy="63" r="6" fill="#fff" />
    </>),
    boxes: (<><Box x={40} y={75} w={65} h={55} /><Box x={108} y={90} w={52} h={40} /><Box x={62} y={35} w={45} h={40} /><rect x="25" y="130" width="150" height="6" rx="3" fill={MINT} /></>),
    search: (<>
      <circle cx="88" cy="68" r="40" fill={PALE} stroke={TEAL} strokeWidth="9" />
      <path d="M118 98l34 34" stroke={CORAL} strokeWidth="14" strokeLinecap="round" />
    </>),
    lost: (<>
      <Box x={55} y={70} w={90} h={60} />
      <path d="M55 70l-18-24h45l18 24 18-24h45l-18 24z" fill="#D3A875" />
      <text x="100" y="45" textAnchor="middle" fontSize="40" fontWeight="700" fill={TEAL}>?</text>
    </>),
  };
  return (
    <svg viewBox="0 0 200 150" className={className} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      {content[name]}
    </svg>
  );
}
