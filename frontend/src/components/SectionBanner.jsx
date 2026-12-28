export default function SectionBanner({ label, title, subtitle, headingRef }) {
  return (
    <section className="office-welcome office-section-banner" aria-label={`${title} section`}>
      <div className="office-welcome-copy">
        <p>{label}</p>
        <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
        <p className="office-section-subtitle">{subtitle}</p>
      </div>
      <span className="office-ring office-ring-large" aria-hidden="true" />
      <span className="office-ring office-ring-small" aria-hidden="true" />
    </section>
  )
}
