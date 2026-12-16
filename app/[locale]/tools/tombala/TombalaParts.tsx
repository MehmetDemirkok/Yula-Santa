"use client";

import { Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { CARD_ROWS, TOMBALA_MIN, TOMBALA_TOTAL, completedRows, type TombalaCard } from "@/lib/tombala/logic";

const BOARD_NUMBERS = Array.from({ length: TOMBALA_TOTAL }, (_, i) => TOMBALA_MIN + i);

/** 1–90 board shared by the single-device and online team games. */
export function CalledNumberBoard({ called, lastNumber }: { called: number[]; lastNumber: number | null }) {
    const calledSet = new Set(called);
    return (
        <section className="ys-card p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="font-heading text-headline-md text-[var(--text-primary)]">Çekilen Sayılar</h2>
                <span className="rounded-full bg-santa-red/10 px-3 py-1 text-label-sm font-bold tabular-nums text-santa-red">
                    {called.length} / {TOMBALA_TOTAL}
                </span>
            </div>
            <div className="grid grid-cols-10 gap-1 sm:gap-1.5" role="list" aria-label="1'den 90'a çekilen sayılar">
                {BOARD_NUMBERS.map((num) => {
                    const isCalled = calledSet.has(num);
                    const isLast = num === lastNumber;
                    return (
                        <div
                            key={num}
                            role="listitem"
                            aria-label={`${num}${isCalled ? " çekildi" : ""}`}
                            className={cn(
                                "flex h-7 items-center justify-center rounded-md text-[11px] font-bold tabular-nums transition-colors sm:h-8 sm:rounded-lg sm:text-xs",
                                isCalled
                                    ? "bg-santa-red text-white shadow-sm"
                                    : "bg-[var(--surface-2)] text-[var(--text-muted)]/70",
                                isLast && "ring-2 ring-[#E09600] ring-offset-1 ring-offset-[var(--card-bg)]"
                            )}
                        >
                            {num}
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

/** 3 × 9 tombala card with automatic marking of called numbers. */
export function TombalaCardView({
    playerName,
    card,
    called,
    lastNumber,
    isWinner = false,
}: {
    playerName: string;
    card: TombalaCard;
    called: number[];
    lastNumber: number | null;
    isWinner?: boolean;
}) {
    const calledSet = new Set(called);
    const doneRows = completedRows(card, calledSet);
    const stageLabel =
        doneRows.length >= CARD_ROWS ? "TOMBALA!" : doneRows.length > 0 ? `${doneRows.length}. Çinko` : "Bekliyor";
    return (
        <article
            className={cn(
                "ys-card p-3.5 transition-shadow sm:p-4",
                isWinner && "ring-2 ring-[#E09600] shadow-[0_18px_40px_-22px_rgba(224,150,0,0.8)]"
            )}
        >
            <header className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                    <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-santa-red/10 text-xs font-black text-santa-red"
                        aria-hidden="true"
                    >
                        {playerName.trim().slice(0, 1).toLocaleUpperCase("tr-TR") || "?"}
                    </span>
                    <h3 className="truncate font-heading text-lg font-extrabold text-[var(--text-primary)]">
                        {playerName}
                    </h3>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                    {isWinner && <Trophy className="h-4 w-4 text-[#E09600]" aria-label="Kazanan" />}
                    <span
                        className={cn(
                            "rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide",
                            doneRows.length >= CARD_ROWS
                                ? "bg-santa-red text-white"
                                : doneRows.length > 0
                                  ? "bg-[#E09600]/15 text-[#8a5d00] dark:text-[#FFD166]"
                                  : "bg-[var(--surface-2)] text-[var(--text-muted)]"
                        )}
                    >
                        {stageLabel}
                    </span>
                </div>
            </header>
            <div role="group" aria-label={`${playerName} kartı`} className="grid grid-cols-9 gap-1 sm:gap-1.5">
                {card.flatMap((row, rowIndex) =>
                    row.map((cell, colIndex) => {
                        const rowComplete = doneRows.includes(rowIndex);
                        const calledCell = cell !== null && calledSet.has(cell);
                        const isLastCell = cell !== null && cell === lastNumber;
                        return (
                            <div
                                key={`${rowIndex}-${colIndex}`}
                                className={cn(
                                    "relative flex h-9 items-center justify-center rounded-lg text-[12px] font-bold tabular-nums sm:h-10 sm:text-[13px]",
                                    cell === null && "bg-transparent",
                                    cell !== null &&
                                        !calledCell &&
                                        "border border-[var(--border-light)] bg-[var(--surface-2)] text-[var(--text-secondary)]",
                                    calledCell && !rowComplete && "bg-santa-red text-white shadow-sm",
                                    calledCell &&
                                        rowComplete &&
                                        "bg-gradient-to-br from-[#E09600] to-[#B97A00] text-white shadow-[0_2px_8px_rgba(224,150,0,0.45)]"
                                )}
                            >
                                {cell ?? ""}
                                {isLastCell && (
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            "absolute right-1 top-1 h-1.5 w-1.5 rounded-full",
                                            rowComplete ? "bg-white" : "bg-[#FFF1C2]"
                                        )}
                                    />
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </article>
    );
}
