"use client";

import { ChevronDown, History } from "lucide-react";
import { Card, EmptyState, RankedBars, formatNumber, formatShare } from "@/components/admin/charts";
import { FeedbackTable } from "@/components/admin/FeedbackTable";
import { QUESTION_LABELS, optionLabel, toolLabel } from "@/lib/feedback/labels";
import { ADMIN_RESPONSE_LIMIT, ROTATION } from "@/lib/feedback/questions";
import type { FeedbackData, FeedbackQuestionSummary } from "@/lib/feedback/store";

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
    return (
        <div className="admin-card flex flex-col gap-2">
            <div className="text-[13px] font-medium text-[var(--text-secondary)]">{label}</div>
            <div className="font-heading text-[28px] font-bold leading-none tracking-tight text-[var(--text-primary)]">{value}</div>
            {hint && <div className="text-[12px] text-[var(--text-muted)]">{hint}</div>}
        </div>
    );
}

function QuestionBars({ question, labelWidth }: { question: FeedbackQuestionSummary; labelWidth?: string }) {
    return (
        <RankedBars
            rows={question.options.map((option) => ({ name: optionLabel(question.question, option.option), count: option.count }))}
            total={question.total}
            labelWidth={labelWidth}
        />
    );
}

export function FeedbackView({ data }: { data: FeedbackData | null }) {
    if (!data) {
        return (
            <div className="admin-card text-[14px] text-[var(--text-secondary)]">
                Geri bildirimler yüklenemedi. Sayfayı yenile; sorun sürerse veritabanı bağlantısını kontrol et.
            </div>
        );
    }

    const funnel = data.funnel;
    const answerRate = funnel && funnel.shown > 0 ? formatShare(funnel.answered, funnel.shown) : "–";
    const currentQuestionIds = new Set<string>(ROTATION);
    const currentQuestions = data.questions.filter((question) => currentQuestionIds.has(question.question));
    const archivedQuestions = data.questions.filter(
        (question) => question.question !== "suggestion" && !currentQuestionIds.has(question.question)
    );
    const archivedTotal = archivedQuestions.reduce((sum, question) => sum + question.total, 0);

    return (
        <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Tile label="Toplam cevap" value={formatNumber(data.total)} hint="Bu ortamda, 12 ay saklanır" />
                <Tile label="Son 7 gün" value={formatNumber(data.last7Days)} />
                <Tile label="Yazılı mesaj" value={formatNumber(data.withText)} hint="Her biri e-postana da gelir" />
                <Tile
                    label="Cevaplama oranı (30 gün)"
                    value={answerRate}
                    hint={funnel ? `${formatNumber(funnel.shown)} gösterim, ${formatNumber(funnel.skipped)} atlama` : "Analitik verisi yok"}
                />
            </div>

            <div className={`grid grid-cols-1 gap-4 ${currentQuestions.length > 1 ? "xl:grid-cols-2" : ""}`}>
                {currentQuestions.map((question) => (
                    <Card
                        key={question.question}
                        title={QUESTION_LABELS[question.question]}
                        subtitle={`Şu an sorulan soru · Secret Santa sonucundan önce gösterilir · ${formatNumber(question.total)} cevap`}
                    >
                        <div className="mb-4 flex flex-wrap items-center gap-2">
                            <span className="ys-chip ys-chip-indigo inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-semibold">
                                Güncel soru
                            </span>
                            <span className="text-[13px] leading-snug text-[var(--text-muted)]">
                                Seçimden sonra kısa bir not istenir; cevaplar anonimdir.
                            </span>
                        </div>
                        {question.total === 0 ? (
                            <EmptyState text="Bu soruya henüz cevap gelmedi. İlk cevap geldiğinde burada görünür." />
                        ) : (
                            <QuestionBars question={question} labelWidth="sm:grid-cols-[210px_minmax(0,1fr)_92px]" />
                        )}
                    </Card>
                ))}
            </div>

            {archivedQuestions.length > 0 && (
                <details className="admin-card group">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 select-none">
                        <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-2">
                                <History className="h-[18px] w-[18px] shrink-0 text-[var(--text-muted)]" aria-hidden />
                                <span className="font-heading text-[16px] font-bold text-[var(--text-primary)]">Eski sorular</span>
                                <span className="rounded-full bg-[var(--admin-hover)] px-2.5 py-0.5 text-[12px] font-semibold tabular-nums text-[var(--text-secondary)]">
                                    {formatNumber(archivedQuestions.length)} soru · {formatNumber(archivedTotal)} cevap
                                </span>
                            </span>
                            <span className="mt-1 block text-[13px] leading-snug text-[var(--text-muted)]">
                                Artık sorulmuyor; geçmiş cevaplar silinmeden burada tutuluyor.
                            </span>
                        </span>
                        <ChevronDown className="h-[18px] w-[18px] shrink-0 text-[var(--text-muted)] transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
                        {archivedQuestions.map((question) => (
                            <section key={question.question} className="rounded-xl border border-[var(--border-light)] p-4">
                                <header className="mb-3 flex items-start justify-between gap-3">
                                    <h3 className="font-heading text-[15px] font-bold leading-snug text-[var(--text-primary)]">
                                        {QUESTION_LABELS[question.question]}
                                    </h3>
                                    <span className="shrink-0 text-[12px] tabular-nums text-[var(--text-muted)]">
                                        {formatNumber(question.total)} cevap
                                    </span>
                                </header>
                                {question.total === 0 ? (
                                    <EmptyState text="Cevap yok" />
                                ) : (
                                    <QuestionBars question={question} labelWidth="sm:grid-cols-[170px_minmax(0,1fr)_92px]" />
                                )}
                            </section>
                        ))}
                    </div>
                </details>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card title="Araca göre" subtitle="Cevabın geldiği yer">
                    <RankedBars rows={data.tools.map((row) => ({ name: toolLabel(row.name), count: row.count }))} />
                </Card>
                <Card title="Dile göre">
                    <RankedBars rows={data.locales} mono />
                </Card>
            </div>

            <FeedbackTable rows={data.responses} limit={ADMIN_RESPONSE_LIMIT} />
        </div>
    );
}
