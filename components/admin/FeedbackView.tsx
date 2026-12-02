"use client";

import { Card, EmptyState, RankedBars, formatNumber, formatShare } from "@/components/admin/charts";
import { FeedbackTable } from "@/components/admin/FeedbackTable";
import { QUESTION_LABELS, optionLabel, toolLabel } from "@/lib/feedback/labels";
import { ADMIN_RESPONSE_LIMIT } from "@/lib/feedback/questions";
import type { FeedbackData } from "@/lib/feedback/store";

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
    return (
        <div className="admin-card flex flex-col gap-2">
            <div className="text-[13px] font-medium text-[var(--text-secondary)]">{label}</div>
            <div className="font-heading text-[28px] font-bold leading-none tracking-tight text-[var(--text-primary)]">{value}</div>
            {hint && <div className="text-[12px] text-[var(--text-muted)]">{hint}</div>}
        </div>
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
    const questions = data.questions.filter((question) => question.question !== "suggestion");
    const answerRate = funnel && funnel.shown > 0 ? formatShare(funnel.answered, funnel.shown) : "–";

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

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {questions.map((question) => (
                    <Card key={question.question} title={QUESTION_LABELS[question.question]} subtitle={`${formatNumber(question.total)} cevap`}>
                        {question.total === 0 ? (
                            <EmptyState text="Henüz cevap yok" />
                        ) : (
                            <RankedBars
                                rows={question.options.map((option) => ({ name: optionLabel(question.question, option.option), count: option.count }))}
                                total={question.total}
                                labelWidth="sm:grid-cols-[190px_minmax(0,1fr)_92px]"
                            />
                        )}
                    </Card>
                ))}
            </div>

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
