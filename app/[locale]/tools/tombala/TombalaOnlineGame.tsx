"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
    Check,
    Copy,
    Crown,
    Dices,
    Loader2,
    LogOut,
    MessageCircle,
    Palette,
    Play,
    Plus,
    RefreshCw,
    Share2,
    Sparkles,
    Ticket,
    TreePine,
    Trophy,
    Users,
    Volume2,
    VolumeX,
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
import type { TombalaSoundName } from "@/lib/tombala/audio";
import { cardThemeById } from "@/lib/tombala/themes";
import {
    CalledNumberBoard,
    TombalaCardOption,
    TombalaCardView,
    TombalaMomentOverlay,
    scrollPlayAreaIntoView,
    type TombalaMoment,
} from "./TombalaParts";
import styles from "./tombala.module.css";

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
    taken: "Bu kart az önce başka bir oyuncu tarafından seçildi. Başka bir renk dene.",
    rate_limited: "Çok fazla istek gönderdin. Biraz bekleyip tekrar dene.",
    unavailable: "Sunucuya şu an ulaşılamıyor. Lütfen biraz sonra tekrar dene.",
};

const errorMessage = (code: string) => ERROR_MESSAGES[code] ?? "Bir şeyler ters gitti. Lütfen tekrar dene.";

const sanitizeCodeInput = (value: string) =>
    value
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, ROOM_CODE_LENGTH);

const INVITE_PARAM = "ekip";

function inviteLink(code: string): string {
    if (typeof window === "undefined") return "";
    try {
        const url = new URL(`${window.location.origin}${window.location.pathname}`);
        url.searchParams.set(INVITE_PARAM, code);
        return url.toString();
    } catch {
        return "";
    }
}

function inviteMessage(teamName: string, code: string): string {
    const url = inviteLink(code);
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

export default function TombalaOnlineGame({
    inviteCode = null,
    onInviteHandled,
    onPlayingChange,
    playSound,
    soundOn = true,
    onToggleSound,
}: {
    /** Invite code from a shared ?ekip=CODE link; joins the lobby once on mount. */
    inviteCode?: string | null;
    onInviteHandled?: () => void;
    onPlayingChange?: (playing: boolean) => void;
    playSound?: (name: TombalaSoundName) => void;
    soundOn?: boolean;
    onToggleSound?: () => void;
} = {}) {
    const [room, setRoom] = useState<RoomView | null>(null);
    const [teamName, setTeamName] = useState("");
    const [joinCode, setJoinCode] = useState("");
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState<"code" | "invite" | null>(null);
    const [moments, setMoments] = useState<TombalaMoment[]>([]);
    const momentIdRef = useRef(0);

    const roomRef = useRef<RoomView | null>(null);
    const busyRef = useRef(false);
    const pollingRef = useRef(false);
    const prevStatusRef = useRef<RoomView["status"] | null>(null);
    const drawRef = useRef<() => void>(() => {});
    const inviteAttemptedRef = useRef(false);
    const playRef = useRef<HTMLDivElement | null>(null);
    const lastSeenStatusRef = useRef<RoomView["status"] | null>(null);

    const inRound = room?.status === "playing" || room?.status === "finished";

    useEffect(() => {
        onPlayingChange?.(inRound);
    }, [inRound, onPlayingChange]);

    useEffect(() => () => onPlayingChange?.(false), [onPlayingChange]);

    const dismissMoment = useCallback((id: number) => {
        setMoments((prev) => (prev[0]?.id === id ? prev.slice(1) : prev));
    }, []);

    // Bring the board and card into view when a round starts or the lobby closes.
    useEffect(() => {
        const status = room?.status ?? null;
        const started = status === "playing" && lastSeenStatusRef.current !== "playing";
        lastSeenStatusRef.current = status;
        if (!started) return;
        const timer = window.setTimeout(() => scrollPlayAreaIntoView(playRef.current), 80);
        return () => window.clearTimeout(timer);
    }, [room?.status]);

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
            if (current && current.code === next.code && current.revision !== next.revision) {
                if (next.called.length > current.called.length) playSound?.("draw");
                const newMoments: TombalaMoment[] = [];
                if (next.status === "finished" && previous !== "finished") {
                    const names =
                        next.winners.length > 0
                            ? next.winners
                            : next.players.filter((player) => player.isWinner).map((player) => player.name);
                    if (names.length > 0) {
                        newMoments.push({ id: ++momentIdRef.current, kind: "tombala", names });
                    }
                } else if (next.status === "playing") {
                    next.players.forEach((player, index) => {
                        if (player.isWinner || player.cinkoCount <= 0 || player.cinkoCount >= 3) return;
                        const byIndex = current.players[index];
                        const previousPlayer =
                            byIndex && byIndex.name === player.name
                                ? byIndex
                                : current.players.find((candidate) => candidate.name === player.name);
                        if (!previousPlayer || player.cinkoCount <= previousPlayer.cinkoCount) return;
                        newMoments.push({
                            id: ++momentIdRef.current,
                            kind: "cinko",
                            names: [player.name],
                            line: player.cinkoCount,
                        });
                    });
                }
                if (newMoments.length > 0) {
                    setMoments((queue) => [...queue, ...newMoments]);
                }
            }
            if (next.status === "lobby") {
                setMoments([]);
            }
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
            setMoments([]);
        }
    }, [playSound]);

    // Restore the team from the browser after a reload.
    useEffect(() => {
        if (inviteCode || inviteAttemptedRef.current) return;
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
    }, [inviteCode, setActiveRoom]);

    // A member arriving from a shared invite link joins the lobby automatically.
    // No cleanup cancellation here: React StrictMode runs effects twice in dev,
    // and the single guarded request must still finish and keep its result.
    useEffect(() => {
        if (!inviteCode || inviteAttemptedRef.current) return;
        inviteAttemptedRef.current = true;
        busyRef.current = true;
        setBusy("join");
        setError(null);
        void (async () => {
            try {
                const next = await requestRoom("/api/tombala/rooms/join", {
                    method: "POST",
                    body: JSON.stringify({ code: inviteCode }),
                });
                setActiveRoom(next);
            } catch (joinError) {
                setError(errorMessage(joinError instanceof ApiError ? joinError.code : "unavailable"));
            } finally {
                busyRef.current = false;
                setBusy(null);
                onInviteHandled?.();
            }
        })();
    }, [inviteCode, onInviteHandled, setActiveRoom]);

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

    const pickCard = (index: number) => {
        const current = roomRef.current;
        if (!current || current.status !== "lobby") return;
        playSound?.("select");
        void perform("pick", async () => {
            const next = await requestRoom(`/api/tombala/rooms/${current.code}/pick`, {
                method: "POST",
                body: JSON.stringify({ pick: index }),
            });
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
                {busy === "join" && (
                    <p
                        role="status"
                        className={cn(styles.panel, "flex items-center justify-center gap-2 px-4 py-3 text-center text-sm font-semibold text-santa-red")}
                    >
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Ekibe katılınıyorsun...
                    </p>
                )}

                <div className="grid gap-5 md:grid-cols-2">
                    <section className={cn(styles.panel, "p-5 sm:p-6")}>
                        <span className={styles.panelAccent} aria-hidden="true" />
                        <div className="mb-4 flex items-start gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#D62839] to-[#8E101B] text-white shadow-[0_8px_18px_-10px_rgba(182,23,34,0.8)] ring-1 ring-[#FFE08A]/40">
                                <Users className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <h2 className="font-heading text-headline-md leading-tight text-[var(--text-primary)]">
                                    Ekip Kur
                                </h2>
                                <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                                    Kendi ekibini oluştur, 6 karakterli davet koduyla üye arkadaşlarını bağla. Herkes
                                    kendi cihazından kendi kartıyla oynar.
                                </p>
                            </div>
                        </div>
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
                        <Button
                            onClick={createTeam}
                            disabled={busy !== null}
                            size="lg"
                            className="ys-festive-cta w-full bg-gradient-to-r from-[#C91E2B] via-[#B61722] to-[#96111D] shadow-[0_14px_30px_-14px_rgba(182,23,34,0.85)] ring-1 ring-[#FFE08A]/35"
                        >
                            <Plus className="h-5 w-5" aria-hidden="true" />
                            {busy === "create" ? "Ekip kuruluyor..." : "Ekip Kur"}
                        </Button>
                    </section>

                    <section className={cn(styles.panel, "p-5 sm:p-6")}>
                        <span className={styles.panelAccent} aria-hidden="true" />
                        <div className="mb-4 flex items-start gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F2C14E] to-[#B97A00] text-[#3B2600] shadow-[0_8px_18px_-10px_rgba(185,122,0,0.75)] ring-2 ring-white/50">
                                <Ticket className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <h2 className="font-heading text-headline-md leading-tight text-[var(--text-primary)]">
                                    Ekibe Katıl
                                </h2>
                                <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                                    Bir üyenin kurduğu ekibe katılmak için {ROOM_CODE_LENGTH} karakterli davet kodunu
                                    gir.
                                </p>
                            </div>
                        </div>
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

                <section className={cn(styles.panel, "p-5 sm:p-6")}>
                    <span className={styles.panelAccent} aria-hidden="true" />
                    <h2 className="mb-3 flex items-center gap-2 font-heading text-headline-md text-[var(--text-primary)]">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E09600]/15 text-[#B97A00] dark:text-[#FFD166]">
                            <TreePine className="h-4 w-4" aria-hidden="true" />
                        </span>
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
                            <li key={item} className="flex items-start gap-2.5">
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-santa-red/10 text-santa-red">
                                    <Check className="h-3 w-3" aria-hidden="true" />
                                </span>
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
    const pool = room.status === "lobby" ? room.pool : null;
    const pickedCount = pool?.filter((option) => option.takenBy !== null).length ?? 0;
    const myPickedOption = pool?.find((option) => option.takenByMe) ?? null;
    const myPickedTheme = myPickedOption ? cardThemeById(myPickedOption.theme) : null;

    return (
        <div className="space-y-5">
            <TombalaMomentOverlay
                moment={moments[0] ?? null}
                onDone={dismissMoment}
                playSound={playSound}
            />
            <ErrorAlert message={error} />

            {/* Team header */}
            <section className={cn(styles.panel, "p-4 sm:p-5")}>
                <span className={styles.panelAccent} aria-hidden="true" />
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                        <p className="inline-flex items-center gap-1.5 rounded-full bg-santa-red/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-santa-red ring-1 ring-santa-red/15">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            Online Ekip ·{" "}
                            {room.status === "lobby" ? "Lobi" : room.status === "playing" ? "Oyun sürüyor" : "Oyun bitti"}
                        </p>
                        <h2 className="mt-2 truncate font-heading text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
                            {room.teamName}
                        </h2>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center rounded-xl border border-dashed border-[#E09600]/50 bg-[#E09600]/10 px-3 py-1.5 font-heading text-base font-black tracking-[0.22em] text-[var(--text-primary)] tabular-nums">
                                {room.code}
                            </span>
                            <button
                                type="button"
                                onClick={copyCode}
                                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-medium)] bg-[var(--card-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-santa-red/40 hover:text-santa-red"
                            >
                                {copied === "code" ? (
                                    <Check className="h-3.5 w-3.5 text-santa-red" aria-hidden="true" />
                                ) : (
                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                {copied === "code" ? "Kopyalandı!" : "Kodu kopyala"}
                            </button>
                            {room.status === "lobby" && (
                                <button
                                    type="button"
                                    onClick={shareInvite}
                                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-medium)] bg-[var(--card-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-santa-red/40 hover:text-santa-red"
                                >
                                    {copied === "invite" ? (
                                        <Check className="h-3.5 w-3.5 text-santa-red" aria-hidden="true" />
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
                                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#25D366]/45 bg-[#25D366]/10 px-3 py-1 text-[11px] font-semibold text-[#128C4A] shadow-sm transition-colors hover:bg-[#25D366]/20 dark:text-[#4ade80]"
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
                        className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-full border border-santa-red/30 bg-[var(--card-bg)] px-4 py-2 text-xs font-bold text-santa-red transition-colors hover:bg-santa-red/10 disabled:pointer-events-none disabled:opacity-50 sm:self-center"
                    >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        {busy === "leave" ? "Ayrılıyor..." : "Ekipten Ayrıl"}
                    </button>
                </div>
                {room.status === "lobby" && (
                    <p className="mt-3 rounded-xl border border-[var(--border-light)] bg-[var(--surface-2)]/60 px-3 py-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                        Arkadaşların {ROOM_CODE_LENGTH} karakterli kodu girip ekibe katılsın. Herkes lobide renkli
                        kartlardan kendi kartını seçer; kurucu oyunu başlattığında seçmeyenlere kalan kartlardan biri
                        dağıtılır.
                    </p>
                )}
            </section>

            {room.status === "lobby" && pool && pool.length > 0 && (
                <section className={cn(styles.panel, "p-4 sm:p-5")}>
                    <span className={styles.panelAccent} aria-hidden="true" />
                    <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#D62839] to-[#8E101B] text-white shadow-[0_8px_18px_-10px_rgba(182,23,34,0.8)] ring-1 ring-[#FFE08A]/40">
                                <Palette className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div>
                                <h2 className="font-heading text-headline-md leading-tight text-[var(--text-primary)]">
                                    Renkli Kartını Seç
                                </h2>
                                <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                                    Lobide renkli kartlardan birini seç; seçimini kurucu oyunu başlatana kadar
                                    değiştirebilirsin.
                                </p>
                            </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {myPickedOption && myPickedTheme && (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-light)] bg-[var(--surface-2)]/70 px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                                    <span
                                        aria-hidden="true"
                                        className="h-2.5 w-2.5 rounded-full ring-1 ring-white/70"
                                        style={{
                                            background: `linear-gradient(135deg, ${myPickedTheme.accent}, ${myPickedTheme.dark})`,
                                        }}
                                    />
                                    Kartın: {myPickedTheme.name}
                                </span>
                            )}
                            <span className="rounded-full bg-santa-red/10 px-3 py-1 text-label-sm font-bold tabular-nums text-santa-red ring-1 ring-santa-red/15">
                                {pickedCount} / {room.players.length} seçti
                            </span>
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {pool.map((option) => {
                            const theme = cardThemeById(option.theme);
                            const takenByOther = option.takenBy !== null && !option.takenByMe;
                            return (
                                <TombalaCardOption
                                    key={option.index}
                                    card={option.card}
                                    theme={theme}
                                    selected={option.takenByMe}
                                    disabled={busy !== null || option.takenBy !== null}
                                    badge={
                                        option.takenByMe
                                            ? "Senin seçimin"
                                            : takenByOther
                                              ? `${option.takenBy} seçti`
                                              : "Seç"
                                    }
                                    ariaLabel={
                                        option.takenByMe
                                            ? `${theme.name} renkli kart senin seçimin`
                                            : takenByOther
                                              ? `${theme.name} kartı ${option.takenBy} tarafından seçildi`
                                              : `${theme.name} renkli kartı seç`
                                    }
                                    onSelect={() => pickCard(option.index)}
                                />
                            );
                        })}
                    </div>
                    <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E09600]" aria-hidden="true" />
                        Kartını seçmeyen üyelere kurucu oyunu başlattığında kalan renkli kartlardan biri otomatik
                        dağıtılır.
                    </p>
                </section>
            )}

            {room.status === "finished" && (
                <section
                    className={cn(styles.winnerBanner, "animate-fade-in p-5 text-center sm:p-6")}
                    aria-live="assertive"
                >
                    <div className="relative mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-[#FFE08A] ring-1 ring-[#FFE08A]/50 shadow-[0_8px_20px_-10px_rgba(0,0,0,0.5)]">
                        <Trophy className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <p className="relative mb-1 text-label-sm font-bold uppercase tracking-[0.22em] text-[#FFE08A]">Tombala!</p>
                    <h2 className="relative font-heading text-3xl font-black tracking-tight text-white sm:text-4xl">
                        {room.winners.length > 0 ? room.winners.join(", ") : "Tur tamamlandı"}
                    </h2>
                    <p className="relative mt-1.5 text-sm text-white/85">Tüm kartı ilk tamamlayan kazanan!</p>
                    <div className="relative mt-4 flex flex-wrap items-center justify-center gap-2">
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
                                {busy === "start" ? "Hazırlanıyor..." : "Yeni Tur"}
                            </button>
                        ) : (
                            <p className="text-sm text-white/85">Kurucu yeni turu başlatabilir.</p>
                        )}
                    </div>
                    <p className="relative mt-2 text-xs text-white/70">
                        Yeni turda lobide yeniden renkli kart seçimi yapılır.
                    </p>
                </section>
            )}

            {room.status !== "lobby" && (
                <div
                    ref={playRef}
                    className="grid scroll-mt-[72px] gap-2.5 sm:scroll-mt-24 sm:gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-start"
                >
                    <div className="shrink-0 space-y-2.5 sm:space-y-4 lg:sticky lg:top-20">
                    {/* Caller */}
                    <section className={cn(styles.stage, "overflow-hidden")}>
                        <span className={styles.panelAccent} aria-hidden="true" />
                        <div className="relative overflow-hidden px-3 pb-3 pt-3 sm:px-6 sm:pb-5 sm:pt-6 lg:pb-4 lg:pt-4">
                            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#E09600]/10 blur-3xl" />
                            <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-santa-red/10 blur-3xl" />
                            <div className="relative flex flex-wrap items-center gap-x-3 gap-y-2 sm:flex-nowrap sm:flex-row sm:justify-between sm:gap-5 lg:gap-3">
                                <div className="flex min-w-0 flex-1 items-center gap-3 sm:shrink-0 sm:flex-initial sm:gap-5 lg:gap-3">
                                    <div
                                        className="relative flex h-[68px] w-[68px] shrink-0 items-center justify-center sm:h-32 sm:w-32 lg:h-20 lg:w-20"
                                        aria-live="polite"
                                        aria-atomic="true"
                                    >
                                        <span className={styles.ballHalo} aria-hidden="true" />
                                        <div
                                            key={lastNumber ?? "empty"}
                                            className={cn(
                                                styles.ball,
                                                styles.ballPop,
                                                "h-[56px] w-[56px] font-heading text-[26px] font-black leading-none tabular-nums tracking-tight sm:h-28 sm:w-28 sm:text-6xl lg:h-16 lg:w-16 lg:text-3xl"
                                            )}
                                        >
                                            {lastNumber ?? "—"}
                                        </div>
                                    </div>
                                    <div className="min-w-0">
                                        <p className="inline-flex items-center gap-1.5 rounded-full bg-santa-red/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.14em] text-santa-red ring-1 ring-santa-red/15 sm:px-2.5 sm:py-1 sm:text-[10px] sm:tracking-[0.16em]">
                                            <span className="h-1.5 w-1.5 rounded-full bg-santa-red" aria-hidden="true" />
                                            {room.status === "finished"
                                                ? "Oyun bitti"
                                                : lastNumber === null
                                                  ? "Tombala hazır"
                                                  : "Son çekilen sayı"}
                                        </p>
                                        <p className="mt-0.5 font-heading text-lg font-extrabold leading-tight tabular-nums text-[var(--text-primary)] sm:mt-2 sm:text-3xl">
                                            {called.length} <span className="text-[var(--text-muted)]">/ 90</span>
                                        </p>
                                        <p className="text-[11px] leading-tight text-[var(--text-secondary)] sm:text-sm">
                                            {90 - called.length > 0
                                                ? `Torbada ${90 - called.length} sayı kaldı`
                                                : "Torba boşaldı"}
                                        </p>
                                    </div>
                                </div>

                                <div className="contents sm:flex sm:flex-col sm:items-end sm:gap-2">
                                    <Button
                                        onClick={drawNumber}
                                        disabled={room.status !== "playing" || busy !== null}
                                        size="lg"
                                        className="ys-festive-cta ml-auto h-[48px] w-auto shrink-0 bg-gradient-to-r from-[#C91E2B] via-[#B61722] to-[#96111D] px-3 py-0 text-sm shadow-[0_14px_30px_-14px_rgba(182,23,34,0.85)] ring-1 ring-[#FFE08A]/35 sm:ml-0 sm:h-auto sm:min-w-[230px] sm:w-auto sm:px-10 sm:py-4 sm:text-lg"
                                    >
                                        <Dices
                                            className={cn("h-5 w-5 shrink-0", busy === "draw" && "animate-spin")}
                                            aria-hidden="true"
                                        />
                                        {busy === "draw" ? "Çekiliyor..." : "Sayı Çek"}
                                    </Button>
                                    <div className={cn("flex w-full flex-nowrap items-center justify-start gap-1.5 overflow-x-auto pb-0.5 sm:w-auto sm:flex-wrap sm:justify-end sm:gap-2 sm:overflow-visible sm:pb-0", styles.noScrollbar)}>
                                        {onToggleSound && (
                                            <button
                                                type="button"
                                                onClick={onToggleSound}
                                                aria-pressed={soundOn}
                                                aria-label={soundOn ? "Sesi kapat" : "Sesi aç"}
                                                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-medium)] bg-[var(--card-bg)] px-2.5 py-1.5 text-[10px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-santa-red/40 hover:text-santa-red sm:px-3 sm:text-[11px]"
                                            >
                                                {soundOn ? (
                                                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                                                ) : (
                                                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                                                )}
                                                Ses {soundOn ? "açık" : "kapalı"}
                                            </button>
                                        )}
                                        {room.status === "playing" && (
                                            <p className="hidden text-center text-[11px] text-[var(--text-muted)] sm:block sm:text-end">
                                                Ekipteki herkes sayı çekebilir. Boşluk tuşu da çalışır.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="relative mt-2.5 h-1.5 overflow-hidden rounded-full border border-[var(--border-light)] bg-[var(--surface-2)] sm:mt-5 sm:h-2.5 lg:mt-3">
                                <div
                                    className={cn(
                                        styles.progressSheen,
                                        "h-full rounded-full bg-gradient-to-r from-santa-red via-[#E09600] to-[#F2C14E] transition-[width] duration-500"
                                    )}
                                    style={{ width: `${(called.length / 90) * 100}%` }}
                                />
                            </div>
                        </div>
                    </section>

                    <CalledNumberBoard called={called} lastNumber={lastNumber} />
                    </div>

                    {room.myCard && (
                        <section aria-label="Tombala kartın" className="min-w-0">
                            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 sm:mb-3">
                                <h2 className="flex items-center gap-2 font-heading text-lg text-[var(--text-primary)] sm:text-headline-md">
                                    <Sparkles className="h-4 w-4 text-[#E09600]" aria-hidden="true" />
                                    Kartın
                                </h2>
                                <p className="hidden items-center gap-1.5 rounded-full border border-[var(--border-light)] bg-[var(--card-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] sm:inline-flex">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#E09600]" aria-hidden="true" />
                                    Çekilen sayılar otomatik işaretlenir
                                </p>
                            </div>
                            <div className="mx-auto w-full max-w-xl lg:mx-0 lg:max-w-none">
                                <TombalaCardView
                                    playerName={myPlayer?.name ?? "Sen"}
                                    card={room.myCard}
                                    called={called}
                                    lastNumber={lastNumber}
                                    isWinner={myPlayer?.isWinner === true}
                                    theme={cardThemeById(room.myTheme)}
                                />
                            </div>
                        </section>
                    )}
                </div>
            )}

            {/* Team members */}
            <section className={cn(styles.panel, "p-4 sm:p-5")}>
                <span className={styles.panelAccent} aria-hidden="true" />
                <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 font-heading text-headline-md text-[var(--text-primary)]">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-santa-red/10 text-santa-red">
                            <Users className="h-4 w-4" aria-hidden="true" />
                        </span>
                        Ekip Üyeleri
                    </h2>
                    <span className="shrink-0 rounded-full bg-santa-red/10 px-3 py-1 text-label-sm font-bold tabular-nums text-santa-red ring-1 ring-santa-red/15">
                        {room.players.length} / {MAX_ROOM_PLAYERS} üye
                    </span>
                </div>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {room.players.map((player, index) => (
                        <li
                            key={`${player.name}-${index}`}
                            className={cn(
                                "flex items-center justify-between gap-2 rounded-xl border bg-[var(--card-bg)] px-3 py-2.5 transition-colors",
                                player.isWinner
                                    ? "border-[#E09600]/60 bg-[#E09600]/10 shadow-[0_8px_20px_-16px_rgba(224,150,0,0.8)]"
                                    : player.isMe
                                      ? "border-santa-red/30 bg-santa-red/5"
                                      : "border-[var(--border-light)]"
                            )}
                        >
                            <span className="flex min-w-0 items-center gap-2.5">
                                <span
                                    className={cn(
                                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-heading text-sm font-black shadow-sm ring-2 ring-[#FFE08A]/50",
                                        player.isWinner
                                            ? "bg-gradient-to-br from-[#F2C14E] to-[#B97A00] text-[#3B2600]"
                                            : "bg-gradient-to-br from-[#D62839] to-[#7B0E1C] text-white"
                                    )}
                                    aria-hidden="true"
                                >
                                    {player.name.trim().slice(0, 1).toLocaleUpperCase("tr-TR") || "?"}
                                </span>
                                <span className="min-w-0">
                                    <span className="block truncate text-sm font-bold text-[var(--text-primary)]">
                                        {player.name}
                                    </span>
                                    <span className="flex items-center gap-1 text-[10px] font-semibold text-[var(--text-muted)]">
                                        {player.isHost && (
                                            <Crown className="h-3 w-3 text-[#E09600]" aria-hidden="true" />
                                        )}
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
                                        ? "bg-gradient-to-r from-[#C91E2B] to-[#8E101B] text-white ring-1 ring-[#FFE08A]/35"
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
                                    className="ys-festive-cta w-full bg-gradient-to-r from-[#C91E2B] via-[#B61722] to-[#96111D] shadow-[0_14px_30px_-14px_rgba(182,23,34,0.85)] ring-1 ring-[#FFE08A]/35"
                                >
                                    <Play className="h-5 w-5" aria-hidden="true" />
                                    {busy === "start" ? "Başlatılıyor..." : "Oyunu Başlat"}
                                </Button>
                                {room.players.length >= MIN_ROOM_PLAYERS && pool && pool.length > 0 && (
                                    <p className="flex items-center justify-center gap-1.5 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
                                        <Palette className="h-3.5 w-3.5 shrink-0 text-[#E09600]" aria-hidden="true" />
                                        {pickedCount >= room.players.length
                                            ? "Tüm üyeler kartını seçti; oyunu başlatabilirsin."
                                            : `${room.players.length - pickedCount} üye henüz kartını seçmedi; başlatırsan kalan kartlar otomatik dağıtılır.`}
                                    </p>
                                )}
                                {room.players.length < MIN_ROOM_PLAYERS && (
                                    <p className="flex items-center justify-center gap-1.5 text-center text-label-sm text-santa-red/85">
                                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                                        Başlamak için en az {MIN_ROOM_PLAYERS} üye gerekli. Davet kodunu arkadaşlarınla
                                        paylaş.
                                    </p>
                                )}
                            </div>
                        ) : (
                            <p className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-medium)] bg-[var(--surface-2)]/60 px-3 py-3 text-center text-sm text-[var(--text-secondary)]">
                                <Sparkles className="h-4 w-4 text-[#E09600]" aria-hidden="true" />
                                Kurucunun oyunu başlatması bekleniyor...
                            </p>
                        )}
                    </>
                )}
            </section>

        </div>
    );
}
