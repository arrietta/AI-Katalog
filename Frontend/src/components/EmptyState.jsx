export default function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-line px-6 py-16 text-center">
      {Icon && (
        <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
          <Icon className="size-6" />
        </div>
      )}
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      {text && <p className="mt-2 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
