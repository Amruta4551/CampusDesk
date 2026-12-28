export default function SectionBanner({ label, title, subtitle, pill, headingRef }) {
  return (
    <section className="office-welcome" aria-label={`${title} section`}>
      <div className="office-welcome-copy">
        <p>{label}</p>
        <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
        <p className="office-section-subtitle">{subtitle}</p>
        <div className="office-badges">
          <span>{pill.label} <b>{pill.value}</b></span>
        </div>
      </div>
      <span className="office-ring office-ring-large" aria-hidden="true" />
      <span className="office-ring office-ring-small" aria-hidden="true" />
    </section>
  )
}
