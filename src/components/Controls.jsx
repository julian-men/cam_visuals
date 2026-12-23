const TARGETS = [
  { id: 'head', label: 'Head' },
  { id: 'body', label: 'Whole body' },
]

function Slider({ id, label, value, min, max, unit = '', disabled, hint, onChange }) {
  return (
    <div className={`slider${disabled ? ' is-disabled' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{`${value}${unit}`}</output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <p id={`${id}-hint`}>{hint}</p>
    </div>
  )
}

function Controls({ modes, settings, onChange, onReset }) {
  const { mode } = settings

  return (
    <section className="controls" aria-label="Effect and tracking controls">
      <fieldset className="modes">
        <legend>Mode</legend>
        {modes.map(({ id, label }) => (
          <label key={id} className={`mode mode-${id}`}>
            <input
              type="radio"
              name="mode"
              value={id}
              checked={mode === id}
              onChange={() => onChange({ mode: id })}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="modes targets">
        <legend>Tracking target</legend>
        {TARGETS.map(({ id, label }) => (
          <label key={id} className="mode">
            <input
              type="radio"
              name="target"
              value={id}
              checked={settings.target === id}
              onChange={() => onChange({ target: id })}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>

      <Slider
        id="intensity"
        label="Intensity"
        min={0}
        max={100}
        unit="%"
        value={settings.intensity}
        disabled={mode === 'clean'}
        hint={mode === 'clean' ? 'Clean mode has no effect to adjust.' : 'How strongly the effect shows.'}
        onChange={(intensity) => onChange({ intensity })}
      />
      <Slider
        id="levels"
        label="Posterize levels"
        min={2}
        max={12}
        value={settings.levels}
        disabled={mode !== 'posterize'}
        hint="Tones per color, in Posterize mode. Fewer is bolder."
        onChange={(levels) => onChange({ levels })}
      />
      <Slider
        id="trail-amount"
        label="Trail amount"
        min={0}
        max={100}
        unit="%"
        value={settings.trailAmount}
        disabled={mode !== 'trails'}
        hint="How long movement lingers, in Motion Trails mode."
        onChange={(trailAmount) => onChange({ trailAmount })}
      />

      <label className="checkbox">
        <input
          type="checkbox"
          checked={settings.mirror}
          onChange={(event) => onChange({ mirror: event.target.checked })}
        />
        Mirror horizontally
      </label>

      <button type="button" onClick={onReset}>
        Reset effects
      </button>
    </section>
  )
}

export default Controls
