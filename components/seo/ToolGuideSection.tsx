import { getToolGuide, type GuideKey } from '@/lib/toolGuides';

/**
 * Visible long-form guide under a tool (Turkish and English). Rendered on the
 * server, open by default, so readers and crawlers see the same text.
 */
export default function ToolGuideSection({ locale, guide }: { locale: string; guide: GuideKey }) {
    const copy = getToolGuide(guide, locale);
    if (!copy) return null;

    return (
        <section className="border-t border-[var(--border-light)]" aria-labelledby={`guide-${guide}`}>
            <article className="max-w-3xl mx-auto px-4 py-8 sm:py-10 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                <h2 id={`guide-${guide}`} className="font-heading text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">
                    {copy.title}
                </h2>
                <p className="mb-6">{copy.intro}</p>
                <div className="space-y-6">
                    {copy.sections.map((section) => (
                        <div key={section.heading}>
                            <h3 className="font-heading text-base sm:text-lg font-bold text-[var(--text-primary)] mb-2">
                                {section.heading}
                            </h3>
                            <div className="space-y-3">
                                {section.paragraphs.map((p) => (
                                    <p key={p}>{p}</p>
                                ))}
                            </div>
                            {section.bullets && (
                                <ul className="mt-3 space-y-1.5">
                                    {section.bullets.map((item) => (
                                        <li key={item} className="flex items-start gap-2">
                                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-santa-red" aria-hidden="true" />
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    ))}
                </div>
            </article>
        </section>
    );
}
