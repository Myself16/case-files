export function RoomObjectIcon({ room }) {
  switch (room) {
    case "Green room":
      return (
        <svg viewBox="0 0 48 48" className="object-icon" aria-hidden="true">
          <rect x="10" y="7" width="22" height="30" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
          <line x1="15" y1="15" x2="27" y2="15" stroke="currentColor" strokeWidth="2" />
          <line x1="15" y1="21" x2="27" y2="21" stroke="currentColor" strokeWidth="2" />
          <line x1="15" y1="27" x2="23" y2="27" stroke="currentColor" strokeWidth="2" />
          <path d="M28 33 L39 14 L42 16 L31 35 L26 37 Z" className="icon-accent" />
        </svg>
      );

    case "Backstage":
      return (
        <svg viewBox="0 0 48 48" className="object-icon" aria-hidden="true">
          <rect x="19" y="8" width="10" height="16" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M14 20 a10 10 0 0 0 20 0" fill="none" stroke="currentColor" strokeWidth="2" />
          <line x1="24" y1="30" x2="24" y2="38" stroke="currentColor" strokeWidth="2" />
          <path d="M16 40 H28" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M31 35 Q37 33 40 39" fill="none" className="icon-accent-stroke" strokeWidth="2" strokeDasharray="3 2" />
          <circle cx="40" cy="39" r="2" className="icon-accent" />
        </svg>
      );

    case "Ticket counter":
      return (
        <svg viewBox="0 0 48 48" className="object-icon" aria-hidden="true">
          <rect x="7" y="16" width="26" height="20" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
          <line x1="7" y1="23" x2="33" y2="23" stroke="currentColor" strokeWidth="2" />
          <rect x="17" y="21" width="6" height="5" rx="1" className="icon-accent" />
          <path d="M13 16 V13 H27 V16" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="38" cy="14" r="4" fill="none" className="icon-accent-stroke" strokeWidth="2" />
          <line x1="38" y1="18" x2="38" y2="30" className="icon-accent-stroke" strokeWidth="2" />
          <line x1="38" y1="26" x2="42" y2="26" className="icon-accent-stroke" strokeWidth="2" />
        </svg>
      );

    case "Food stalls":
      return (
        <svg viewBox="0 0 48 48" className="object-icon" aria-hidden="true">
          <rect x="6" y="15" width="36" height="24" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M16 15 L19 10 H29 L32 15" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="24" cy="27" r="7.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="24" cy="27" r="3" className="icon-accent" />
          <circle cx="36" cy="20" r="1.5" className="icon-accent" />
        </svg>
      );

    default:
      return null;
  }
}

export function ClueObjectBadge({ description = "" }) {
  const lower = description.toLowerCase();

  if (lower.includes("photo") || lower.includes("camera")) {
    return (
      <svg viewBox="0 0 24 24" className="clue-mini-icon" aria-hidden="true">
        <rect x="3" y="6" width="18" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="12" cy="12.5" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M8 6l1.5-2h5L16 6" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    );
  }

  if (lower.includes("microphone") || lower.includes("cable")) {
    return (
      <svg viewBox="0 0 24 24" className="clue-mini-icon" aria-hidden="true">
        <rect x="9" y="3" width="6" height="10" rx="3" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M6 10a6 6 0 0 0 12 0" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <line x1="12" y1="16" x2="12" y2="21" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    );
  }

  if (lower.includes("key") || lower.includes("handover")) {
    return (
      <svg viewBox="0 0 24 24" className="clue-mini-icon" aria-hidden="true">
        <circle cx="8" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <line x1="12" y1="12" x2="21" y2="12" stroke="currentColor" strokeWidth="1.7" />
        <line x1="17" y1="12" x2="17" y2="16" stroke="currentColor" strokeWidth="1.7" />
        <line x1="20" y1="12" x2="20" y2="15" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    );
  }

  if (lower.includes("cash") || lower.includes("ledger") || lower.includes("money")) {
    return (
      <svg viewBox="0 0 24 24" className="clue-mini-icon" aria-hidden="true">
        <rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className="clue-mini-icon" aria-hidden="true">
      <path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <line x1="9" y1="11" x2="16" y2="11" stroke="currentColor" strokeWidth="1.7" />
      <line x1="9" y1="15" x2="14" y2="15" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

export function SoundToggleIcon({ muted }) {
  return muted ? (
    <svg viewBox="0 0 24 24" className="sound-icon" aria-hidden="true">
      <path d="M4 9v6h4l5 4V5L8 9H4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <line x1="17" y1="9" x2="22" y2="15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="22" y1="9" x2="17" y2="15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="sound-icon" aria-hidden="true">
      <path d="M4 9v6h4l5 4V5L8 9H4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M16.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M19.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
