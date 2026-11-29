/**
 * Server-only, read-only access to the results of the retired TikTok
 * extension giveaways, so old /verify/<id> links keep working. Nothing writes
 * to `tiktok_giveaways` any more; only drawn rows are read, and only the
 * fields the page shows (never the owner token or the comments).
 */
import { neon } from '@neondatabase/serverless';

export type ArchivedResult = {
    winners: { name: string; comment?: string }[];
    backups: { name: string }[];
    total: number;
    eligible: number;
    seed: string;
    at: string;
};

export type ArchivedGiveaway = {
    id: string;
    videoUrl: string;
    countUserOnce: boolean;
    keyword: string;
    result: ArchivedResult;
    drawnAt: string | null;
};

export function isValidArchivedGiveawayId(id: string): boolean {
    return /^YS-TT-[A-Z0-9]{8}$/.test(id);
}

export async function getArchivedGiveaway(id: string): Promise<ArchivedGiveaway | null> {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url || !isValidArchivedGiveawayId(id)) return null;
    const db = neon(url);
    try {
        const rows = await db`
            SELECT id, video_url, count_user_once, keyword, result, drawn_at
            FROM tiktok_giveaways
            WHERE id = ${id} AND status = 'drawn' AND result IS NOT NULL
            LIMIT 1
        `;
        const row = rows[0] as Record<string, unknown> | undefined;
        if (!row) return null;
        const result = row.result as ArchivedResult;
        if (!Array.isArray(result?.winners)) return null;
        return {
            id: String(row.id),
            videoUrl: String(row.video_url),
            countUserOnce: Boolean(row.count_user_once),
            keyword: row.keyword ? String(row.keyword) : '',
            result: { ...result, backups: Array.isArray(result.backups) ? result.backups : [] },
            drawnAt: row.drawn_at ? String(row.drawn_at) : null,
        };
    } catch {
        // Table missing or database unreachable: the link just shows as invalid.
        return null;
    }
}
