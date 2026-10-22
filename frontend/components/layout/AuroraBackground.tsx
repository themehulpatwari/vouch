/**
 * Fixed, slowly drifting color blobs behind the page. The colors come from the
 * nearest `data-role` (--aurora-1..3), so each role gets its own palette.
 * Glass surfaces need this behind them to look like glass.
 */
export function AuroraBackground() {
  return (
    <div aria-hidden className="aurora">
      <div className="aurora-blob" />
      <div className="aurora-blob" />
      <div className="aurora-blob" />
    </div>
  );
}
