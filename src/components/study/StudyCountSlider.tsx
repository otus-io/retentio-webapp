interface StudyCountSliderProps {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  /** Announced instead of `value` */
  valueText: string
  isDisabled?: boolean
  /** Shown under the two ends */
  ends: [number, number]
}

/** A plain range input: react-aria's slider cannot announce anything but its own value. */
export default function StudyCountSlider({
  label, value, min, max, onChange, valueText, isDisabled, ends,
}: StudyCountSliderProps) {
  return (
    <div className="flex w-full flex-col gap-1">
      <input
        type="range"
        aria-label={label}
        aria-valuetext={valueText}
        className="w-full cursor-pointer accent-accent disabled:cursor-default disabled:opacity-50"
        min={min}
        max={max}
        value={value}
        disabled={isDisabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div aria-hidden className="flex justify-between text-sm text-muted tabular-nums">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
    </div>
  )
}
