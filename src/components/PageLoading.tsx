/** Shown the moment a link is tapped, while the page itself is on its way. */
export default function PageLoading() {
  return (
    <div role="status" className="page-loading">
      <span className="sr-only">Opening…</span>
      <i />
      <i />
      <i />
    </div>
  );
}
