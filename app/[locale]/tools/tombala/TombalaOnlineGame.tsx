"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
    Check,
    Copy,
    Dices,
    LogOut,
    MessageCircle,
    Play,
    Plus,
    RefreshCw,
    Share2,
    Ticket,
    Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { celebrate } from "@/lib/celebrate";
import { trackDraw } from "@/lib/analytics/client";
import { cn } from "@/lib/utils";
import {
    MAX_ROOM_PLAYERS,
    MIN_ROOM_PLAYERS,
    ROOM_CODE_LENGTH,
    ROOM_STORAGE_KEY,
    normalizeRoomCode,
    type RoomView,
} from "@/lib/tombala/rooms";
import { CalledNumberBoard, TombalaCardView } from "./TombalaParts";

class ApiError extends Error {
    constructor(public code: string) {
        super(code);
        this.name = "ApiError";
    }
}

async function parseError(response: Response): Promise<ApiError> {
    let code = "unavailable";
    try {
        const data: unknown = await response.json();
        if (data && typeof data === "object" && "error" in data) {
            const value = (data as { error?: unknown }).error;
            if (typeof value === "string") code = value;
        }
    } catch {
        /* ignore */
    }
    return new ApiError(code);
}

async function requestRoom(url: string, init?: RequestInit): Promise<RoomView> {
    let response: Response;
    try {
        response = await fetch(url, { ...init, cache: "no-store" });
    } catch {
        throw new ApiError("unavailable");
    }
    if (!response.ok) throw await parseError(response);
    const data: unknown = await response.json().catch(() => null);
    const room = data && typeof data === "object" && "room" in data ? (data as { room?: unknown }).room : null;
    if (!room || typeof room !== "object") throw new ApiError("unavailable");
    return room as RoomView;
}

async function requestOk(url: string, init?: RequestInit): Promise<void> {
    let response: Response;
    try {
        response = await fetch(url, { ...init, cache: "no-store" });
    } catch {
        throw new ApiError("unavailable");
    }
    if (!response.ok) throw await parseError(response);
}

const ERROR_MESSAGES: Record<string, string> = {
    unauthorized: "Oturumun sona ermiş. Lütfen tekrar giriş yap.",
    not_found: "Böyle bir ekip bulunamadı ya da ekip kapandı. Kodu kontrol et.",
    not_member: "Bu ekibin üyesi değilsin ya da ekipten çıkarıldın.",
    invalid: "Geçersiz işlem. Lütfen kodu ve bilgileri kontrol et.",
    not_host: "Bu işlemi sadece ekip kurucusu yapabilir.",
    already_started: "Bu ekipte oyun çoktan başlamış. Yeni bir ekip kurup arkadaşlarını davet edebilirsin.",
    full: `Bu ekip dolu (en fazla ${MAX_ROOM_PLAYERS} üye).`,
    need_players: `Oyunu başlatmak için en az ${MIN_ROOM_PLAYERS} üye gerekli.`,
    rate_limited: "Çok fazla istek gönderdin. Biraz bekleyip tekrar dene.",
    unavailable: "Sunucuya şu an ulaşılamıyor. Lütfen biraz sonra tekrar dene.",
};

const errorMessage = (code: string) => ERROR_MESSAGES[code] ?? "Bir şeyler ters gitti. Lütfen tekrar dene.";

const sanitizeCodeInput = (value: string) =>
    value
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, ROOM_CODE_LENGTH);

function inviteMessage(teamName: string, code: string): string {
    const url =
        typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "";
    return `Tombala ekibime katıl! Ekip: ${teamName} — Davet kodu: ${code}. ${url}`.trim();
}

function whatsappInviteUrl(teamName: string, code: string): string {
    return `https://wa.me/?text=${encodeURIComponent(inviteMessage(teamName, code))}`;
}

function stageLabel(player: RoomView["players"][number], status: RoomView["status"]): string {
    if (status === "lobby") return "Hazır";
    if (player.cinkoCount >= 3) return "TOMBALA!";
    if (player.cinkoCount > 0) return `${player.cinkoCount}. Çinko`;
    return "Bekliyor";
}

function ErrorAlert({ message }: { message: string | null }) {
    if (!message) return null;
    return (
        <p
            role="alert"
            className="rounded-xl border border-santa-red/30 bg-santa-red/10 px-4 py-3 text-sm font-medium text-santa-red"
        >
            {message}
        </p>
    );
}

export default function TombalaOnlineGame() {
    const [room, setRoom] = useState<RoomView | null>(null);
    const [teamName, setTeamName] = useState("");
    const [joinCode, setJoinCode] = useState("");
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState<"code" | "invite" | null>(null);

    const roomRef = useRef<RoomView | null>(null);
    const busyRef = useRef(false);
    const pollingRef = useRef(false);
    const prevStatusRef = useRef<RoomView["status"] | null>(null);
    const drawRef = useRef<() => void>(() => {});

    const setActiveRoom = useCallback((next: RoomView | null) => {
        const current = roomRef.current;
        // Ignore an older response that arrives after a newer state of the same room.
        if (next && current && current.code === next.code && next.revision < current.revision) return;
        const previous = prevStatusRef.current;
        roomRef.current = next;
        setRoom(next);
        try {
            if (next) window.localStorage.setItem(ROOM_STORAGE_KEY, next.code);
            else window.localStorage.removeItem(ROOM_STORAGE_KEY);
        } catch {
            /* storage unavailable */
        }
        if (next) {
            if (previous === "playing" && next.status === "finished") {
                celebrate({ duration: 3000 });
                const me = next.players.find((player) => player.isMe);
                if (me?.isHost) {
                    trackDraw("tombala", {
                        participants: next.players.length,
                        winners: Math.max(1, next.winners.length),
                    });
                }
            }
            prevStatusRef.current = next.status;
        } else {
            prevStatusRef.current = null;
        }
    }, []);

    // Restore the team from the browser after a reload.
    useEffect(() => {
        let saved: string | null = null;
        try {
            saved = window.localStorage.getItem(ROOM_STORAGE_KEY);
        } catch {
            saved = null;
        }
        const code = normalizeRoomCode(saved);
        if (!code) return;
        let cancelled = false;
        (async () => {
            try {
                const restored = await requestRoom(`/api/tombala/rooms/${code}`);
                if (!cancelled) setActiveRoom(restored);
            } catch (restoreError) {
                if (cancelled) return;
                if (
                    restoreError instanceof ApiError &&
                    (restoreError.code === "not_found" ||
                        restoreError.code === "not_member" ||
                        restoreError.code === "invalid")
                ) {
                    setActiveRoom(null);
                }
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [setActiveRoom]);

    // Poll the shared room state while in a team.
    useEffect(() => {
        const code = room?.code;
        if (!code) return;
        const intervalMs = room?.status === "finished" ? 5000 : 2500;
        let cancelled = false;
        const poll = async () => {
            if (pollingRef.current || busyRef.current || document.hidden) return;
            pollingRef.current = true;
            try {
                const next = await requestRoom(`/api/tombala/rooms/${code}`);
                if (cancelled) return;
                const current = roomRef.current;
                if (!current || current.code !== code) return;
                if (
                    current.revision !== next.revision ||
                    current.status !== next.status ||
                    current.players.length !== next.players.length ||
                    current.winners.join("|") !== next.winners.join("|")
                ) {
                    setActiveRoom(next);
                }
            } catch (pollError) {
                if (cancelled) return;
                if (
                    pollError instanceof ApiError &&
                    (pollError.code === "not_found" ||
                        pollError.code === "not_member" ||
                        pollError.code === "invalid")
                ) {
                    setActiveRoom(null);
                    setError(errorMessage(pollError.code));
                }
            } finally {
                pollingRef.current = false;
            }
        };
        const timer = window.setInterval(poll, intervalMs);
        const onVisibility = () => {
            if (!document.hidden) void poll();
        };
        document.addEventListener("visibilitychange", onVisibility);
        return () => {
            cancelled = true;
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [room?.code, room?.status, setActiveRoom]);

    const perform = async (action: string, run: () => Promise<void>) => {
        if (busyRef.current) return;
        busyRef.current = true;
        setBusy(action);
        setError(null);
        try {
            await run();
        } catch (actionError) {
            setError(errorMessage(actionError instanceof ApiError ? actionError.code : "unavailable"));
        } finally {
            busyRef.current = false;
            setBusy(null);
        }
    };

    const createTeam = () => {
        void perform("create", async () => {
            const next = await requestRoom("/api/tombala/rooms", {
                method: "POST",
                body: JSON.stringify({ teamName }),
            });
            setActiveRoom(next);
            setTeamName("");
        });
    };

    const joinTeam = () => {
        const code = normalizeRoomCode(joinCode);
        if (!code) {
            setError(`Davet kodu ${ROOM_CODE_LENGTH} karakter olmalı (I, O, 0 ve 1 kullanılmaz).`);
            return;
        }
        void perform("join", async () => {
            const next = await requestRoom("/api/tombala/rooms/join", {
                method: "POST",
                body: JSON.stringify({ code }),
            });
            setActiveRoom(next);
            setJoinCode("");
        });
    };

    const startRound = () => {
        const current = roomRef.current;
        if (!current) return;
        void perform("start", async () => {
            const next = await requestRoom(`/api/tombala/rooms/${current.code}/start`, { method: "POST" });
            setActiveRoom(next);
        });
    };

    const drawNumber = () => {
        const current = roomRef.current;
        if (!current || current.status !== "playing") return;
        void perform("draw", async () => {
            const next = await requestRoom(`/api/tombala/rooms/${current.code}/draw`, { method: "POST" });
            setActiveRoom(next);
        });
    };

    const leaveTeam = () => {
        const current = roomRef.current;
        if (!current) return;
        void perform("leave", async () => {
            await requestOk(`/api/tombala/rooms/${current.code}`, { method: "DELETE" });
            setActiveRoom(null);
            setError(null);
        });
    };

    useEffect(() => {
        drawRef.current = drawNumber;
    });

    // Space bar draws the next number while a team round is running.
    useEffect(() => {
        if (room?.status !== "playing") return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.code !== "Space" || event.repeat) return;
            const target = event.target as HTMLElement | null;
            if (target) {
                const tag = target.tagName;
                if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || target.isContentEditable) return;
            }
            event.preventDefault();
            drawRef.current();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [room?.status]);

    const copyCode = async () => {
        const current = roomRef.current;
        if (!current) return;
        try {
            await navigator.clipboard.writeText(current.code);
            setCopied("code");
            setTimeout(() => setCopied(null), 1800);
        } catch {
            /* clipboard unavailable */
        }
    };

    const shareInvite = async () => {
        const current = roomRef.current;
        if (!current) return;
        const text = inviteMessage(current.teamName, current.code);
        if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
            try {
                await navigator.share({ text });
                return;
            } catch {
                /* user cancelled */
            }
        }
        try {
            await navigator.clipboard.writeText(text);
            setCopied("invite");
            setTimeout(() => setCopied(null), 1800);
        } catch {
            /* clipboard unavailable */
        }
    };

    if (!room) {
        return (
            <div className="space-y-5">
                <ErrorAlert message={error} />

                <div className="grid gap-5 md:grid-cols-2">
                    <section className="ys-card p-5 sm:p-6">
                        <div className="mb-1 flex items-center gap-2">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-santa-red/10 text-santa-red">
                                <Users className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <h2 className="font-heading text-headline-md text-[var(--text-primary)]">Ekip Kur</h2>
                        </div>
                        <p className="mb-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                            Kendi ekibini oluştur, 6 karakterli davet koduyla üye arkadaşlarını bağla. Herkes kendi
                            cihazından kendi kartıyla oynar.
                        </p>
                        <label htmlFor="tombala-team-name" className="mb-2 block text-label-md text-[var(--text-secondary)]">
                            Ekip adı
                        </label>
                        <Input
                            id="tombala-team-name"
                            type="text"
                            value={teamName}
                            maxLength={40}
                            onChange={(event) => setTeamName(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === "Enter") createTeam();
                            }}
                            placeholder="Örn. Yılbaşı Ekibi"
                            className="mb-3 focus:border-santa-red/40"
                            disabled={busy !== null}
                        />
                        <Button onClick={createTeam} disabled={busy !== null} size="lg" className="w-full">
                            <Plus className="h-5 w-5" aria-hidden="true" />
                            {busy === "create" ? "Ekip kuruluyor..." : "Ekip Kur"}
                        </Button>
                    </section>

                    <section className="ys-card p-5 sm:p-6">
                        <div className="mb-1 flex items-center gap-2">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-santa-red/10 text-santa-red">
                                <Ticket className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <h2 className="font-heading text-headline-md text-[var(--text-primary)]">Ekibe Katıl</h2>
                        </div>
                        <p className="mb-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                            Bir üyenin kurduğu ekibe katılmak için {ROOM_CODE_LENGTH} karakterli davet kodunu gir.
                        </p>
                        <label htmlFor="tombala-join-code" className="mb-2 block text-label-md text-[var(--text-secondary)]">
                            Davet kodu
                        </label>
                        <Input
                            id="tombala-join-code"
                            type="text"
                            value={joinCode}
                            maxLength={ROOM_CODE_LENGTH}
                            autoCapitalize="characters"
                            autoComplete="off"
                            spellCheck={false}
                            onChange={(event) => setJoinCode(sanitizeCodeInput(event.target.value))}
                            onKeyDown={(event) => {
                                if (event.key === "Enter") joinTeam();
                            }}
                            placeholder="Örn. K7M2PQ"
                            className="mb-3 text-center font-heading text-lg font-black uppercase tracking-[0.3em] focus:border-santa-red/40"
                            disabled={busy !== null}
                        />
                        <Button
                            onClick={joinTeam}
                            disabled={busy !== null || joinCode.length !== ROOM_CODE_LENGTH}
                            size="lg"
                            className="w-full"
                        >
                            <Ticket className="h-5 w-5" aria-hidden="true" />
                            {busy === "join" ? "Katılınıyor..." : "Ekibe Katıl"}
                        </Button>
                    </section>
                </div>

                <section className="ys-card p-5 sm:p-6">
                    <h2 className="mb-3 font-heading text-headline-md text-[var(--text-primary)]">
                        Online ekip nasıl işler?
                    </h2>
                    <ul className="space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {[
                            "Ekip kuran üye 6 karakterli bir kod alır; diğer üyeler bu kodu girerek aynı ekibe bağlanır.",
                            `Bir ekipte en az ${MIN_ROOM_PLAYERS}, en fazla ${MAX_ROOM_PLAYERS} üye oynayabilir. Kurucu "Oyunu Başlat" dediğinde herkese ayrı bir kart dağıtılır.`,
                            "Ekipteki her üye \"Sayı Çek\" diyebilir; çekilen sayılar tüm üyelerin ekranına birkaç saniye içinde yansır.",
                            "Bir üye aynı anda yalnızca bir ekipte oynayabilir; başka ekibe geçerken eski ekipten ayrılmış sayılır. Ekipler en fazla 24 saat saklanır.",
                            "Sadece eğlence amaçlıdır: Para, bahis, ödül veya maddi kazanç yoktur. Oyun ücretsizdir ve yalnızca aile ve arkadaşlarla yılbaşı gibi özel günlerde eğlenmek içindir.",
                        ].map((item) => (
                            <li key={item} className="flex items-start gap-2">
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-santa-red" aria-hidden="true" />
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        );
    }

    const myPlayer = room.players.find((player) => player.isMe) ?? null;
    const isHost = myPlayer?.isHost === true;
    const called = room.called;
    const lastNumber = room.lastNumber;

    return (
        <div className="space-y-5">
            <ErrorAlert message={error} />

            {/* Team header */}
            <section className="ys-card p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                        <p className="text-label-sm font-semibold uppercase tracking-[0.16em] text-santa-red/80">
                            Online Ekip ·{" "}
                            {room.status === "lobby" ? "Lobi" : room.status === "playing" ? "Oyun sürüyor" : "Oyun bitti"}
                        </p>
                        <h2 className="truncate font-heading text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
                            {room.teamName}
                        </h2>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className="rounded-lg border border-[var(--border-light)] bg-[var(--surface-2)] px-2.5 py-1 font-heading text-base font-black tracking-[0.2em] text-[var(--text-primary)] tabular-nums">
                                {room.code}
                            </span>
                            <button
                                type="button"
                                onClick={copyCode}
                                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-light)] px-3 py-1 text-[11px] font-semibold text-[var(--text-muted)] transition-colors hover:border-santa-red/40 hover:text-santa-red"
                            >
                                {copied === "code" ? (
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                {copied === "code" ? "Kopyalandı!" : "Kodu kopyala"}
                            </button>
                            {room.status === "lobby" && (
                                <button
                                    type="button"
                                    onClick={shareInvite}
                                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-light)] px-3 py-1 text-[11px] font-semibold text-[var(--text-muted)] transition-colors hover:border-santa-red/40 hover:text-santa-red"
                                >
                                    {copied === "invite" ? (
                                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                    ) : (
                                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    )}
                                    {copied === "invite" ? "Kopyalandı!" : "Davet et"}
                                </button>
                            )}
                            {room.status === "lobby" && (
                                <a
                                    href={whatsappInviteUrl(room.teamName, room.code)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#25D366]/45 bg-[#25D366]/10 px-3 py-1 text-[11px] font-semibold text-[#128C4A] transition-colors hover:bg-[#25D366]/20 dark:text-[#4ade80]"
                                >
                                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    WhatsApp&apos;tan paylaş
                                </a>
                            )}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={leaveTeam}
                        disabled={busy !== null}
                        className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-full border border-santa-red/30 px-4 py-2 text-xs font-bold text-santa-red transition-colors hover:bg-santa-red/10 disabled:pointer-events-none disabled:opacity-50 sm:self-center"
                    >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        {busy === "leave" ? "Ayrılıyor..." : "Ekipten Ayrıl"}
                    </button>
                </div>
                {room.status === "lobby" && (
                    <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                        Arkadaşların {ROOM_CODE_LENGTH} karakterli kodu girip ekibe katılsın. Kurucu oyunu başlattığında
                        her üyeye ayrı bir tombala kartı dağıtılır.
                    </p>
                )}
            </section>

            {room.status === "finished" && (
                <section className="ys-winner-reveal animate-fade-in p-5 text-center sm:p-6" aria-live="assertive">
                    <p className="mb-1 text-3xl" aria-hidden="true">
                        🎉
                    </p>
                    <p className="mb-1 text-label-sm font-bold uppercase tracking-[0.22em] text-white/75">Tombala!</p>
                    <h2 className="font-heading text-3xl font-black tracking-tight sm:text-4xl">
                        {room.winners.length > 0 ? room.winners.join(", ") : "Tur tamamlandı"}
                    </h2>
                    <p className="mt-1.5 text-sm text-white/85">Tüm kartı ilk tamamlayan kazanan!</p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        {isHost ? (
                            <button
                                type="button"
                                onClick={startRound}
                                disabled={busy !== null}
                                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-santa-red shadow-lg transition hover:bg-red-50 disabled:pointer-events-none disabled:opacity-60"
                            >
                                <RefreshCw
                                    className={cn("h-4 w-4", busy === "start" && "animate-spin")}
                                    aria-hidden="true"
                                />
                                {busy === "start" ? "Hazırlanıyor..." : "Yeni Oyun"}
                            </button>
                        ) : (
                            <p className="text-sm text-white/85">Kurucu yeni oyun başlatabilir.</p>
                        )}
                    </div>
                </section>
            )}

            {/* Team members */}
            <section className="ys-card p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 className="font-heading text-headline-md text-[var(--text-primary)]">Ekip Üyeleri</h2>
                    <span className="rounded-full bg-santa-red/10 px-3 py-1 text-label-sm font-bold tabular-nums text-santa-red">
                        {room.players.length} / {MAX_ROOM_PLAYERS} üye
                    </span>
                </div>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {room.players.map((player, index) => (
                        <li
                            key={`${player.name}-${index}`}
                            className={cn(
                                "flex items-center justify-between gap-2 rounded-xl border px-3 py-2",
                                player.isWinner
                                    ? "border-[#E09600]/60 bg-[#E09600]/10"
                                    : player.isMe
                                      ? "border-santa-red/30 bg-santa-red/5"
                                      : "border-[var(--border-light)]"
                            )}
                        >
                            <span className="flex min-w-0 items-center gap-2">
                                <span
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-santa-red/10 text-xs font-black text-santa-red"
                                    aria-hidden="true"
                                >
                                    {player.name.trim().slice(0, 1).toLocaleUpperCase("tr-TR") || "?"}
                                </span>
                                <span className="min-w-0">
                                    <span className="block truncate text-sm font-bold text-[var(--text-primary)]">
                                        {player.name}
                                    </span>
                                    <span className="block text-[10px] font-semibold text-[var(--text-muted)]">
                                        {[player.isMe ? "Sen" : null, player.isHost ? "Kurucu" : null]
                                            .filter(Boolean)
                                            .join(" · ") || "Üye"}
                                    </span>
                                </span>
                            </span>
                            <span
                                className={cn(
                                    "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide",
                                    player.cinkoCount >= 3 && room.status !== "lobby"
                                        ? "bg-santa-red text-white"
                                        : room.status !== "lobby" && player.cinkoCount > 0
                                          ? "bg-[#E09600]/15 text-[#8a5d00] dark:text-[#FFD166]"
                                          : "bg-[var(--surface-2)] text-[var(--text-muted)]"
                                )}
                            >
                                {stageLabel(player, room.status)}
                            </span>
                        </li>
                    ))}
                </ul>

                {room.status === "lobby" && (
                    <>
                        {isHost ? (
                            <div className="mt-4 space-y-2">
                                <Button
                                    onClick={startRound}
                                    disabled={busy !== null || room.players.length < MIN_ROOM_PLAYERS}
                                    size="lg"
                                    className="w-full"
                                >
                                    <Play className="h-5 w-5" aria-hidden="true" />
                                    {busy === "start" ? "Başlatılıyor..." : "Oyunu Başlat"}
                                </Button>
                                {room.players.length < MIN_ROOM_PLAYERS && (
                                    <p className="text-center text-label-sm text-santa-red/80">
                                        Başlamak için en az {MIN_ROOM_PLAYERS} üye gerekli. Davet kodunu arkadaşlarınla
                                        paylaş.
                                    </p>
                                )}
                            </div>
                        ) : (
                            <p className="mt-4 rounded-xl bg-[var(--surface-2)] px-3 py-2.5 text-center text-sm text-[var(--text-secondary)]">
                                Kurucunun oyunu başlatması bekleniyor...
                            </p>
                        )}
                    </>
                )}
            </section>

            {room.status !== "lobby" && (
                <>
                    {/* Caller */}
                    <section className="ys-card overflow-hidden shadow-xl shadow-santa-red/5">
                        <div
                            className="relative overflow-hidden px-4 pb-5 pt-5 sm:px-6"
                            style={{
                                background:
                                    "radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--santa-red) 14%, transparent) 0%, transparent 55%), linear-gradient(180deg, var(--surface-2) 0%, var(--card-bg) 100%)",
                            }}
                        >
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-4">
                                    <div
                                        className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-[#D62839] via-santa-red to-[#8E101B] text-white shadow-[0_14px_30px_-12px_rgba(182,23,34,0.75)] sm:h-28 sm:w-28"
                                        aria-live="polite"
                                        aria-atomic="true"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="absolute left-2 top-1.5 text-[10px] text-[#FFE08A]"
                                        >
                                            ✦
                                        </span>
                                        <span
                                            aria-hidden="true"
                                            className="absolute bottom-2 right-2 text-[10px] text-[#FFE08A]"
                                        >
                                            ✦
                                        </span>
                                        <span
                                            className={cn(
                                                "font-heading text-5xl font-black tabular-nums tracking-tight sm:text-6xl",
                                                lastNumber !== null && "animate-fade-in"
                                            )}
                                        >
                                            {lastNumber ?? "—"}
                                        </span>
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-label-sm font-semibold uppercase tracking-[0.16em] text-santa-red/80">
                                            {room.status === "finished"
                                                ? "Oyun bitti"
                                                : lastNumber === null
                                                  ? "Tombala hazır"
                                                  : "Son çekilen sayı"}
                                        </p>
                                        <p className="mt-1 font-heading text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
                                            {called.length} / 90
                                        </p>
                                        <p className="text-sm text-[var(--text-secondary)]">
                                            {90 - called.length > 0
                                                ? `Torbada ${90 - called.length} sayı kaldı`
                                                : "Torba boşaldı"}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-2 sm:items-end">
                                    <Button
                                        onClick={drawNumber}
                                        disabled={room.status !== "playing" || busy !== null}
                                        size="lg"
                                        className="w-full sm:min-w-[220px] sm:w-auto"
                                    >
                                        <Dices
                                            className={cn("h-5 w-5", busy === "draw" && "animate-spin")}
                                            aria-hidden="true"
                                        />
                                        {busy === "draw" ? "Çekiliyor..." : "Sayı Çek"}
                                    </Button>
                                    {room.status === "playing" && (
                                        <p className="text-center text-[11px] text-[var(--text-muted)] sm:text-end">
                                            Ekipteki herkes sayı çekebilir. Boşluk tuşu da çalışır.
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--border-light)]">
                                <div
                                    className="h-full rounded-full bg-gradient-to-r from-santa-red to-[#E09600] transition-[width] duration-300"
                                    style={{ width: `${(called.length / 90) * 100}%` }}
                                />
                            </div>
                        </div>
                    </section>

                    <CalledNumberBoard called={called} lastNumber={lastNumber} />

                    {room.myCard && (
                        <section aria-label="Tombala kartın">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h2 className="font-heading text-headline-md text-[var(--text-primary)]">Kartın</h2>
                                <p className="text-label-sm text-[var(--text-muted)]">
                                    Çekilen sayılar otomatik işaretlenir
                                </p>
                            </div>
                            <div className="mx-auto max-w-xl">
                                <TombalaCardView
                                    playerName={myPlayer?.name ?? "Sen"}
                                    card={room.myCard}
                                    called={called}
                                    lastNumber={lastNumber}
                                    isWinner={myPlayer?.isWinner === true}
                                />
                            </div>
                        </section>
                    )}
                </>
            )}
        </div>
    );
}
