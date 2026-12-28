// Automatically picks up AI portrait PNGs placed in src/assets/portraits/ without 404 console errors
const portraitModules = import.meta.glob("../assets/portraits/*.png", {
  eager: true,
  import: "default",
});

function getPortraitSrc(slug) {
  return portraitModules[`../assets/portraits/${slug}.png`] || null;
}

const PORTRAIT_THEMES = {
  riya: {
    bgFrom: "#231922",
    bgTo: "#101114",
    rim: "#d64a4a",
    secondary: "#5b7c99",
    badge: "EVENT HEAD"
  },
  arjun: {
    bgFrom: "#191c2b",
    bgTo: "#101114",
    rim: "#8b6fd6",
    secondary: "#d64a4a",
    badge: "VOCALS"
  },
  meera: {
    bgFrom: "#26201a",
    bgTo: "#101114",
    rim: "#d49b3f",
    secondary: "#bd414a",
    badge: "TREASURER"
  },
  kabir: {
    bgFrom: "#172220",
    bgTo: "#101114",
    rim: "#5fa89a",
    secondary: "#d49b3f",
    badge: "PHOTO"
  },
  sana: {
    bgFrom: "#281820",
    bgTo: "#101114",
    rim: "#d66078",
    secondary: "#aaaab1",
    badge: "ANCHOR"
  }
};

function PortraitArtwork({ slug }) {
  switch (slug) {
    case "riya":
      return (
        <>
          {/* Ponytail & hair */}
          <path d="M74 36 C82 40 86 52 82 68" stroke="#1d1a20" strokeWidth="9" strokeLinecap="round" fill="none" />
          <path d="M32 54 C30 28 42 18 52 18 C64 18 74 28 72 54 C68 42 62 34 52 34 C42 34 36 42 32 54 Z" fill="#1d1a20" />
          {/* Shoulders / utility jacket */}
          <path d="M16 104 C18 76 34 68 50 68 C66 68 82 76 84 104 Z" fill="#23242b" />
          <path d="M39 68 L50 88 L61 68" fill="none" stroke="#d64a4a" strokeWidth="1.6" />
          {/* Head & neck */}
          <rect x="44" y="57" width="12" height="14" rx="5" fill="#9a6b56" />
          <ellipse cx="50" cy="46" rx="15" ry="18" fill="#b47f66" />
          {/* Fringe */}
          <path d="M35 42 C38 29 52 24 66 36 C61 32 50 31 35 42 Z" fill="#1d1a20" />
          {/* Eyes & brows */}
          <line x1="41" y1="43" x2="47" y2="42" stroke="#1b1616" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="53" y1="42" x2="59" y2="43" stroke="#1b1616" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="44" cy="46" r="1.6" fill="#191616" />
          <circle cx="56" cy="46" r="1.6" fill="#191616" />
          <path d="M46 54 Q50 56 54 54" stroke="#6b3f35" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          {/* Backstage headset */}
          <path d="M33 48 C31 30 69 30 67 48" fill="none" stroke="#9aa0ab" strokeWidth="2.2" />
          <rect x="30" y="45" width="5" height="9" rx="2" fill="#d64a4a" />
          <path d="M33 53 Q37 60 47 58" fill="none" stroke="#9aa0ab" strokeWidth="1.4" />
        </>
      );

    case "arjun":
      return (
        <>
          {/* Denim jacket */}
          <path d="M14 104 C16 74 34 66 50 66 C66 66 84 74 86 104 Z" fill="#212636" />
          <path d="M38 66 L50 86 L62 66" fill="#14161e" />
          <line x1="50" y1="86" x2="50" y2="104" stroke="#3c4663" strokeWidth="1.6" />
          {/* Neck & head */}
          <rect x="43" y="57" width="14" height="14" rx="5" fill="#92634e" />
          <ellipse cx="50" cy="45" rx="15.5" ry="18.5" fill="#ad775d" />
          {/* Swept wavy hair */}
          <path d="M33 42 C32 22 48 16 64 24 C70 28 71 38 67 44 C64 33 55 29 44 31 C39 32 36 37 33 42 Z" fill="#19181e" />
          {/* Light stubble */}
          <path d="M37 52 C40 61 60 61 63 52 C59 58 41 58 37 52 Z" fill="#1b1818" opacity="0.35" />
          {/* Eyes & mouth */}
          <line x1="40" y1="42" x2="47" y2="43" stroke="#181515" strokeWidth="2" strokeLinecap="round" />
          <line x1="53" y1="43" x2="60" y2="42" stroke="#181515" strokeWidth="2" strokeLinecap="round" />
          <circle cx="44" cy="46" r="1.6" fill="#171414" />
          <circle cx="56" cy="46" r="1.6" fill="#171414" />
          <path d="M46 54 H54" stroke="#61372f" strokeWidth="1.5" strokeLinecap="round" />
          {/* Stage mic silhouette edge */}
          <circle cx="77" cy="70" r="6" fill="#2e313b" stroke="#8b6fd6" strokeWidth="1.2" />
          <line x1="77" y1="76" x2="77" y2="102" stroke="#474c5c" strokeWidth="3.5" />
        </>
      );

    case "meera":
      return (
        <>
          {/* Long dark hair behind shoulders */}
          <path d="M30 40 C26 62 28 80 33 90 L67 90 C72 80 74 62 70 40 Z" fill="#191618" />
          {/* Tailored blazer */}
          <path d="M16 104 C18 75 34 67 50 67 C66 67 82 75 84 104 Z" fill="#26242a" />
          <path d="M41 67 L50 87 L59 67" fill="#d8d1c7" opacity="0.88" />
          <path d="M41 67 L50 88 L46 104 H34 Z" fill="#1e1c22" />
          <path d="M59 67 L50 88 L54 104 H66 Z" fill="#1e1c22" />
          {/* Neck & head */}
          <rect x="44" y="57" width="12" height="14" rx="5" fill="#a2715a" />
          <ellipse cx="50" cy="45" rx="14.5" ry="17.5" fill="#bd896e" />
          {/* Side-parted hair */}
          <path d="M34 43 C34 23 50 18 66 28 C68 33 67 40 65 44 C60 31 46 28 34 43 Z" fill="#191618" />
          {/* Thin round glasses */}
          <circle cx="43.5" cy="45.5" r="5" fill="rgba(212,155,63,0.08)" stroke="#d49b3f" strokeWidth="1.4" />
          <circle cx="56.5" cy="45.5" r="5" fill="rgba(212,155,63,0.08)" stroke="#d49b3f" strokeWidth="1.4" />
          <line x1="48.5" y1="45.5" x2="51.5" y2="45.5" stroke="#d49b3f" strokeWidth="1.4" />
          <circle cx="43.5" cy="45.5" r="1.5" fill="#1a1616" />
          <circle cx="56.5" cy="45.5" r="1.5" fill="#1a1616" />
          <path d="M46 54 Q50 53 54 54" stroke="#6b3f35" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </>
      );

    case "kabir":
      return (
        <>
          {/* Hoodie shoulders */}
          <path d="M14 104 C16 74 34 66 50 66 C66 66 84 74 86 104 Z" fill="#1f2c29" />
          <path d="M36 66 Q50 78 64 66" fill="none" stroke="#314540" strokeWidth="4" />
          {/* Camera strap */}
          <path d="M37 68 L41 104" stroke="#5fa89a" strokeWidth="2.8" />
          <path d="M63 68 L59 104" stroke="#5fa89a" strokeWidth="2.8" />
          {/* Hanging DSLR silhouette */}
          <rect x="38" y="88" width="24" height="16" rx="3" fill="#15171c" stroke="#454c56" strokeWidth="1.2" />
          <circle cx="50" cy="96" r="5" fill="#232830" stroke="#5fa89a" strokeWidth="1.2" />
          {/* Neck & head */}
          <rect x="43" y="57" width="14" height="14" rx="5" fill="#94654d" />
          <ellipse cx="50" cy="45" rx="15" ry="18" fill="#b17c60" />
          {/* Messy short curls */}
          <path d="M33 43 C32 24 44 17 58 20 C68 23 70 35 66 43 C63 32 54 27 42 30 C37 32 35 37 33 43 Z" fill="#1c191a" />
          {/* Eyes & slight smirk */}
          <line x1="40" y1="42" x2="47" y2="42" stroke="#181515" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="53" y1="42" x2="60" y2="42" stroke="#181515" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="44" cy="46" r="1.6" fill="#171414" />
          <circle cx="56" cy="46" r="1.6" fill="#171414" />
          <path d="M46 54 Q51 56 55 53" stroke="#633a30" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </>
      );

    case "sana":
    default:
      return (
        <>
          {/* Flowing dark hair */}
          <path d="M29 44 C26 65 27 83 34 94 L66 94 C73 83 74 65 71 44 Z" fill="#20161b" />
          {/* Burgundy turtleneck */}
          <path d="M16 104 C18 76 34 68 50 68 C66 68 82 76 84 104 Z" fill="#4f202c" />
          <rect x="42" y="61" width="16" height="11" rx="3" fill="#632837" />
          {/* Neck & head */}
          <ellipse cx="50" cy="45" rx="14.5" ry="17.5" fill="#c18e73" />
          {/* Hair framing face */}
          <path d="M33 46 C31 24 46 16 62 24 C69 29 70 40 66 48 C63 33 54 27 42 30 C37 33 35 39 33 46 Z" fill="#20161b" />
          {/* Earrings */}
          <circle cx="34.5" cy="51" r="2.2" fill="#d66078" />
          <circle cx="65.5" cy="51" r="2.2" fill="#d66078" />
          {/* Eyes & soft smile */}
          <line x1="40.5" y1="42.5" x2="47" y2="41.8" stroke="#1b1517" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="53" y1="41.8" x2="59.5" y2="42.5" stroke="#1b1517" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="44" cy="46" r="1.5" fill="#181415" />
          <circle cx="56" cy="46" r="1.5" fill="#181415" />
          <path d="M46 53.5 Q50 56 54 53.5" stroke="#853944" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </>
      );
  }
}

export function SuspectPortrait({
  name,
  size = "md",
  flagged = false,
  speaking = false
}) {
  const slug = String(name || "").toLowerCase();
  const theme = PORTRAIT_THEMES[slug] || PORTRAIT_THEMES.riya;
  const portraitSrc = getPortraitSrc(slug);
  const gradId = `portrait-bg-${slug}-${size}`;
  const rimId = `portrait-rim-${slug}-${size}`;

  return (
    <div
      className={`suspect-portrait size-${size} ${flagged ? "is-flagged" : ""} ${
        speaking ? "is-speaking" : ""
      }`}
      style={{
        "--portrait-rim": theme.rim,
        "--portrait-secondary": theme.secondary
      }}
    >
      {portraitSrc ? (
        <img
          src={portraitSrc}
          alt={`${name} portrait`}
          className="portrait-photo"
        />
      ) : (
        <svg
          viewBox="0 0 100 100"
          className="portrait-svg"
          role="img"
          aria-label={`${name} illustrated noir portrait`}
        >
          <defs>
            <radialGradient id={gradId} cx="35%" cy="28%" r="78%">
              <stop offset="0%" stopColor={theme.bgFrom} />
              <stop offset="100%" stopColor={theme.bgTo} />
            </radialGradient>
            <radialGradient id={rimId} cx="80%" cy="20%" r="55%">
              <stop offset="0%" stopColor={theme.rim} stopOpacity="0.42" />
              <stop offset="100%" stopColor={theme.rim} stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect width="100" height="100" fill={`url(#${gradId})`} />
          <rect width="100" height="100" fill={`url(#${rimId})`} />
          <circle cx="50" cy="46" r="34" fill="none" stroke={theme.rim} strokeOpacity="0.18" strokeDasharray="3 4" />
          <PortraitArtwork slug={slug} />
          {/* Subtle noir lower vignette */}
          <linearGradient id={`${gradId}-fade`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="68%" stopColor="#101114" stopOpacity="0" />
            <stop offset="100%" stopColor="#101114" stopOpacity="0.6" />
          </linearGradient>
          <rect width="100" height="100" fill={`url(#${gradId}-fade)`} />
        </svg>
      )}
      {flagged && <span className="portrait-pulse-ring" aria-hidden="true" />}
      {speaking && <span className="portrait-speaking-ring" aria-hidden="true" />}
    </div>
  );
}
