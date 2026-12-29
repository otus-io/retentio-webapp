const PIECES = 60
const COLORS = ['bg-accent', 'bg-success', 'bg-warning', 'bg-danger']

/** Spreads the pieces evenly but without a visible pattern; the same on every render. */
const spread = (i: number, factor: number) => (i * factor) % 1

/** Paper falling once over the done screen. Decoration only: it takes no clicks and screen readers skip it. */
export default function StudyConfetti() {
  return (
    <div
      aria-hidden
      data-testid="confetti"
      className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden"
    >
      {Array.from({ length: PIECES }, (_, i) => (
        <span
          key={i}
          className={`absolute h-1.5 w-2.5 opacity-0 animate-[confetti-fall_1.6s_ease-in] ${COLORS[i % COLORS.length]}`}
          style={{ left: `${spread(i, 0.618) * 100}%`, animationDelay: `${spread(i * i, 0.377) * 400}ms` }}
        />
      ))}
    </div>
  )
}
