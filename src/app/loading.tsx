export default function Loading() {
  return (
    <div className="page-stack route-loading-shell" aria-hidden="true">
      <section className="route-loading-hero">
        <div className="route-loading-title route-loading-shimmer" />
        <div className="route-loading-copy route-loading-shimmer" />
      </section>

      <section className="route-loading-strip">
        {Array.from({ length: 4 }, (_, index) => (
          <div className="route-loading-chip route-loading-shimmer" key={index} />
        ))}
      </section>

      <section className="route-loading-grid">
        {Array.from({ length: 6 }, (_, index) => (
          <article className="route-loading-card" key={index}>
            <div className="route-loading-card-kicker route-loading-shimmer" />
            <div className="route-loading-card-title route-loading-shimmer" />
            <div className="route-loading-card-copy route-loading-shimmer" />
            <div className="route-loading-card-copy route-loading-shimmer route-loading-card-copy-short" />
          </article>
        ))}
      </section>
    </div>
  );
}
