export default function ProgressBar({
  value,
  label,
  barClass = 'bg-indigo-500',
  heightClass = 'h-1.5',
  className = ''
}) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-track ${heightClass} ${className}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${barClass}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
