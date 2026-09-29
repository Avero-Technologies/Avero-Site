type PlaceholderNoticeProps = {
  title?: string;
  children?: React.ReactNode;
};

export function PlaceholderNotice({ title = "Content pending", children }: PlaceholderNoticeProps) {
  return (
    <div role="note" className="rounded-xl bg-paper p-5 text-sm text-ink-600 shadow-hairline">
      <p className="tech-label">{title}</p>
      <div className="mt-2">
        {children ?? "Real content will replace this section when available."}
      </div>
    </div>
  );
}
