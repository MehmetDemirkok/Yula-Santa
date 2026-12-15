"use client";

/**
 * Every feedback answer, one row each: filter by question, tool or "written
 * only", search the notes, page through, and download what is shown as CSV.
 */

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, MessageSquareText, Search } from "lucide-react";
import { Card, EmptyState, formatNumber } from "@/components/admin/charts";
import { QUESTION_LABELS, optionLabel, toolLabel } from "@/lib/feedback/labels";
import { optionEmoji, type QuestionId } from "@/lib/feedback/questions";
import type { FeedbackResponse } from "@/lib/feedback/store";

const PAGE_SIZE = 25;

const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Istanbul" });
const timeFormat = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

const selectClass =
    "h-[40px] rounded-lg border border-[var(--border-medium)] bg-[var(--admin-surface-solid)] px-3 text-[13px] font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--text-secondary)]";

/**
 * Lower case for searching. Turkish rules turn "I" into "ı", so "Instagram"
 * would never match "instagram"; folding ı to i makes i/ı/I/İ all equal.
 */
export function foldForSearch(value: string): string {
    return value.toLocaleLowerCase("tr-TR").replace(/ı/g, "i");
}

function csvCell(value: string): string {
    // A leading =, +, - or @ would run as a formula in a spreadsheet.
    const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(rows: FeedbackResponse[]) {
    const header = ["Tarih", "Saat", "Soru", "Cevap", "Araç", "Dil", "Not"];
    const lines = rows.map((row) => {
        const date = new Date(row.createdAt);
        return [
            dateFormat.format(date),
            timeFormat.format(date),
            QUESTION_LABELS[row.question] ?? row.question,
            optionLabel(row.question, row.option),
            toolLabel(row.tool),
            row.locale,
            row.text ?? "",
        ]
            .map(csvCell)
            .join(",");
    });
    // The BOM makes Excel read Turkish characters correctly.
    const blob = new Blob(["﻿" + [header.map(csvCell).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `yulasanta-geri-bildirim-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
}

export function FeedbackTable({ rows, limit }: { rows: FeedbackResponse[]; limit: number }) {
    const [question, setQuestion] = useState<QuestionId | "all">("all");
    const [tool, setTool] = useState<string>("all");
    const [writtenOnly, setWrittenOnly] = useState(false);
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(0);

    const tools = useMemo(() => [...new Set(rows.map((row) => row.tool))], [rows]);
    const questions = useMemo(() => [...new Set(rows.map((row) => row.question))], [rows]);

    const filtered = useMemo(() => {
        const needle = foldForSearch(query.trim());
        return rows.filter(
            (row) =>
                (question === "all" || row.question === question) &&
                (tool === "all" || row.tool === tool) &&
                (!writtenOnly || row.text) &&
                (!needle || foldForSearch(row.text ?? "").includes(needle))
        );
    }, [rows, question, tool, writtenOnly, query]);

    const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const current = Math.min(page, pages - 1);
    const visible = filtered.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
    const reset = () => setPage(0);

    return (
        <Card
            title="Tüm cevaplar"
            subtitle={`Her satır bir cevap, en yenisi üstte${rows.length >= limit ? ` (son ${formatNumber(limit)} cevap)` : ""}.`}
        >
            <div className="mb-4 flex flex-wrap items-center gap-2">
                <label className="relative min-w-[200px] flex-1">
                    <span className="sr-only">Notlarda ara</span>
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-[16px] w-[16px] -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
                    <input
                        type="search"
                        value={query}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            reset();
                        }}
                        placeholder="Notlarda ara…"
                        className={`${selectClass} w-full pl-9 font-normal`}
                    />
                </label>
                <select
                    aria-label="Soru"
                    value={question}
                    onChange={(event) => {
                        setQuestion(event.target.value as QuestionId | "all");
                        reset();
                    }}
                    className={selectClass}
                >
                    <option value="all">Tüm sorular</option>
                    {questions.map((id) => (
                        <option key={id} value={id}>
                            {QUESTION_LABELS[id] ?? id}
                        </option>
                    ))}
                </select>
                <select
                    aria-label="Araç"
                    value={tool}
                    onChange={(event) => {
                        setTool(event.target.value);
                        reset();
                    }}
                    className={selectClass}
                >
                    <option value="all">Tüm araçlar</option>
                    {tools.map((id) => (
                        <option key={id} value={id}>
                            {toolLabel(id)}
                        </option>
                    ))}
                </select>
                <button
                    type="button"
                    aria-pressed={writtenOnly}
                    onClick={() => {
                        setWrittenOnly((value) => !value);
                        reset();
                    }}
                    className={`inline-flex h-[40px] items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition-colors ${
                        writtenOnly
                            ? "bg-[var(--text-primary)] text-[var(--background)]"
                            : "border border-[var(--border-medium)] text-[var(--text-secondary)] hover:bg-[var(--admin-hover)]"
                    }`}
                >
                    <MessageSquareText className="h-[15px] w-[15px]" aria-hidden />
                    Sadece yazılı
                </button>
                <button
                    type="button"
                    onClick={() => downloadCsv(filtered)}
                    disabled={filtered.length === 0}
                    className="inline-flex h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-medium)] px-3 text-[13px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--admin-hover)] disabled:opacity-40"
                >
                    <Download className="h-[15px] w-[15px]" aria-hidden />
                    CSV indir
                </button>
            </div>

            {filtered.length === 0 ? (
                <EmptyState text={rows.length === 0 ? "Henüz cevap yok" : "Bu filtreye uyan cevap yok"} />
            ) : (
                <>
                    <div className="-mx-1 overflow-x-auto">
                        <table className="w-full min-w-[820px] text-left text-[14px]">
                            <thead>
                                <tr className="border-b border-[var(--border-medium)] text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                                    <th className="px-2 py-2.5 font-semibold">Tarih</th>
                                    <th className="px-2 py-2.5 font-semibold">Soru</th>
                                    <th className="px-2 py-2.5 font-semibold">Cevap</th>
                                    <th className="px-2 py-2.5 font-semibold">Araç</th>
                                    <th className="px-2 py-2.5 font-semibold">Dil</th>
                                    <th className="px-2 py-2.5 font-semibold">Not</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((row) => {
                                    const date = new Date(row.createdAt);
                                    return (
                                        <tr key={row.id} className="border-b border-[var(--border-light)] align-top hover:bg-[var(--admin-hover)]">
                                            <td className="whitespace-nowrap px-2 py-2.5">
                                                <div className="tabular-nums text-[var(--text-primary)]">{dateFormat.format(date)}</div>
                                                <div className="tabular-nums text-[12px] text-[var(--text-muted)]">{timeFormat.format(date)}</div>
                                            </td>
                                            <td className="px-2 py-2.5 text-[var(--text-secondary)]">{QUESTION_LABELS[row.question] ?? row.question}</td>
                                            <td className="whitespace-nowrap px-2 py-2.5 font-semibold text-[var(--text-primary)]">
                                                <span aria-hidden className="mr-1.5">{optionEmoji(row.question, row.option)}</span>
                                                {optionLabel(row.question, row.option)}
                                            </td>
                                            <td className="whitespace-nowrap px-2 py-2.5 text-[var(--text-secondary)]">{toolLabel(row.tool)}</td>
                                            <td className="px-2 py-2.5 font-mono text-[12px] uppercase text-[var(--text-muted)]">{row.locale}</td>
                                            <td className="max-w-[360px] px-2 py-2.5">
                                                {row.text ? (
                                                    <p dir="auto" className="whitespace-pre-wrap break-words text-[var(--text-primary)]">{row.text}</p>
                                                ) : (
                                                    <span className="text-[var(--text-muted)]">–</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--text-muted)]">
                        <span className="tabular-nums">
                            {formatNumber(current * PAGE_SIZE + 1)}–{formatNumber(current * PAGE_SIZE + visible.length)} / {formatNumber(filtered.length)} cevap
                        </span>
                        {pages > 1 && (
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    aria-label="Önceki sayfa"
                                    disabled={current === 0}
                                    onClick={() => setPage(current - 1)}
                                    className="flex h-[36px] w-[36px] items-center justify-center rounded-lg border border-[var(--border-medium)] text-[var(--text-secondary)] hover:bg-[var(--admin-hover)] disabled:opacity-40"
                                >
                                    <ChevronLeft className="h-[16px] w-[16px]" aria-hidden />
                                </button>
                                <span className="px-2 tabular-nums">
                                    {current + 1} / {pages}
                                </span>
                                <button
                                    type="button"
                                    aria-label="Sonraki sayfa"
                                    disabled={current >= pages - 1}
                                    onClick={() => setPage(current + 1)}
                                    className="flex h-[36px] w-[36px] items-center justify-center rounded-lg border border-[var(--border-medium)] text-[var(--text-secondary)] hover:bg-[var(--admin-hover)] disabled:opacity-40"
                                >
                                    <ChevronRight className="h-[16px] w-[16px]" aria-hidden />
                                </button>
                            </div>
                        )}
                    </div>
                </>
            )}
        </Card>
    );
}
