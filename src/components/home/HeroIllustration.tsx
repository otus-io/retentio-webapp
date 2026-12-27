const OUTLINE_CARDS = [
  { glyph: '字', transform: 'translate(95 105) rotate(-14)' },
  { glyph: 'あ', transform: 'translate(270 70) rotate(6)' },
  { glyph: 'é', transform: 'translate(470 100) rotate(16)' },
  { glyph: 'ñ', transform: 'translate(70 350) rotate(10)' },
  { glyph: '語', transform: 'translate(505 385) rotate(-10)' },
]

const INK = '#10130c'
const PAPER = '#fafafa'
const ORANGE = '#f26440'
const RED = '#c2331a'

/** Decorative: a flashcard whose typo is being corrected in pencil, over a scatter of outlined cards. */
export default function HeroIllustration({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 560 480" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeOpacity=".42" strokeWidth="1.5" strokeLinecap="round">
        {OUTLINE_CARDS.map(({ glyph, transform }) => (
          <g key={glyph} transform={transform}>
            <rect x="-65" y="-85" width="130" height="170" rx="12" />
            <text textAnchor="middle" fontSize="46" fontWeight="500">{glyph}</text>
            <path d="M-38 34H38M-26 52H26" />
          </g>
        ))}
      </g>
      <g transform="translate(285 270) rotate(-5)" fontFamily="Georgia, serif" fontWeight="700" textAnchor="middle">
        <rect x="-140" y="-105" width="280" height="225" rx="18" fill={INK} />
        <rect x="-150" y="-118" width="280" height="225" rx="18" fill="#ffe66b" stroke={INK} strokeWidth="5" />
        <path
          d="M-150-70V-100A18 18 0 0 1-132-118H112A18 18 0 0 1 130-100V-70Z"
          fill={ORANGE}
          stroke={INK}
          strokeWidth="5"
        />
        <circle cx="-122" cy="-94" r="7" fill={INK} />
        <circle cx="-98" cy="-94" r="7" fill={PAPER} />
        <text x="-10" y="24" fontSize="60" fill={INK}>jurney</text>
        <text x="-73" y="-27" fontSize="40" fontStyle="italic" fill={RED}>o</text>
        <path
          d="M-83 50-73 34-63 50"
          fill="none"
          stroke={RED}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M-100 76H80" stroke={INK} strokeWidth="5" strokeLinecap="round" opacity=".3" />
      </g>
      <g transform="translate(236 334) rotate(38)" stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <path d="M0 0 32-15 32 15Z" fill={PAPER} />
        <path d="M0 0 12-6V6Z" fill={INK} />
        <rect x="32" y="-15" width="128" height="30" fill={ORANGE} />
        <path d="M32 0H160" strokeWidth="2" />
        <rect x="160" y="-15" width="16" height="30" fill="#d0d5d2" />
        <path d="M176-15H190A12 12 0 0 1 202-3V3A12 12 0 0 1 190 15H176Z" fill={PAPER} />
      </g>
    </svg>
  )
}
