interface SectionTitleProps {
  eyebrow?: string;
  title: string;
  description?: string;
}

export function SectionTitle({ eyebrow, title, description }: SectionTitleProps) {
  return (
    <div className="space-y-2">
      {eyebrow ? <p className="text-sm font-medium text-campus-pine">{eyebrow}</p> : null}
      <h2 className="text-2xl font-semibold tracking-normal text-campus-ink md:text-3xl">{title}</h2>
      {description ? <p className="max-w-2xl text-sm leading-6 text-slate-600">{description}</p> : null}
    </div>
  );
}
