import { useId } from 'react'

export function RangeSlider({
  label,
  min,
  max,
  step = 1,
  valueMin,
  valueMax,
  onChange,
  formatValue = (v) => String(v),
  errorMin = '',
  errorMax = '',
  ariaLabelMin = '',
  ariaLabelMax = '',
}) {
  const sliderId = useId()
  const safeMin = Math.max(min, Math.min(valueMin, max))
  const safeMax = Math.min(max, Math.max(valueMax, safeMin))

  const span = max - min || 1
  const leftPct = ((safeMin - min) / span) * 100
  const rightPct = ((safeMax - min) / span) * 100
  const widthPct = Math.max(0, rightPct - leftPct)

  //Gdy lewy uchwyt jest blisko prawej krawedzi, podbijamy mu z-index, zeby nie zablokowal przesuwania w lewo.
  const minOnTop = safeMin >= max - (max - min) * 0.1

  function handleMinChange(event) {
    const raw = Number(event.target.value)
    const nextMin = Math.min(raw, safeMax)
    onChange(nextMin, safeMax)
  }

  function handleMaxChange(event) {
    const raw = Number(event.target.value)
    const nextMax = Math.max(raw, safeMin)
    onChange(safeMin, nextMax)
  }

  return (
    <div className="arn-range-field">
      <div className="arn-range-head">
        <span className="arn-label" id={`${sliderId}-label`}>
          {label}
        </span>
        <span className="arn-range-value mono">
          {formatValue(safeMin)} – {formatValue(safeMax)}
        </span>
      </div>

      <div className="arn-range-slider" aria-labelledby={`${sliderId}-label`}>
        <div className="arn-range-track" aria-hidden="true">
          <div
            className="arn-range-fill"
            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
          />
        </div>

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={safeMin}
          onChange={handleMinChange}
          aria-label={ariaLabelMin || `${label} min`}
          className={`arn-range-input ${minOnTop ? 'is-top' : ''}`.trim()}
        />

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={safeMax}
          onChange={handleMaxChange}
          aria-label={ariaLabelMax || `${label} max`}
          className="arn-range-input"
        />
      </div>

      {(errorMin || errorMax) && (
        <span className="arn-field-error" role="alert">
          {errorMin || errorMax}
        </span>
      )}
    </div>
  )
}
