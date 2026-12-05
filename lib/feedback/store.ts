/**
 * Feedback answers on Neon (server-only; never import from a client component).
 *
 * A row is a question id, an option id, the tool, the locale and an optional
 * note. There is no visitor id, IP, user agent or e-mail, so answers cannot be
 * tied to a person or a draw. Rows older than `RETENTION_DAYS` are purged by a
 * small chance on each write, as there is no cron job.
 *
 * Local dev and production share one database, so DDL must only ever add things.
 */
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { ADMIN_RESPONSE_LIMIT, QUESTIONS, type CleanFeedback, type QuestionId } from "./questions";

export const RETENTION_DAYS = 365;

let sql: NeonQueryFunction<false, false> | null = null;
let schemaReady: Promise<void> | null = null;

function getSql() {
    if (sql) return sql;
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL missing");
    sql = neon(url);
    return sql;
}

export function isFeedbackConfigured(): boolean {
    return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
}

export function feedbackEnv(): string {
    return process.env.VERCEL_ENV || "development";
}

async function ensureSchema() {
    if (!schemaReady) {
        const db = getSql();
        schemaReady = (async () => {
            await db`
                CREATE TABLE IF NOT EXISTS feedback_responses (
                    id BIGSERIAL PRIMARY KEY,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                    env TEXT NOT NULL,
                    question TEXT NOT NULL,
                    option TEXT NOT NULL,
                    tool TEXT NOT NULL,
                    locale TEXT NOT NULL,
                    text TEXT
                )
            `;
            await db`CREATE INDEX IF NOT EXISTS feedback_responses_env_time ON feedback_responses (env, created_at DESC)`;
        })().catch((error) => {
            schemaReady = null;
            throw error;
        });
    }
    return schemaReady;
}

/** Stores one answer and returns its id. */
export async function insertFeedback(feedback: CleanFeedback): Promise<string> {
    await ensureSchema();
    const db = getSql();
    const rows = (await db`
        INSERT INTO feedback_responses (env, question, option, tool, locale, text)
        VALUES (${feedbackEnv()}, ${feedback.question}, ${feedback.option}, ${feedback.tool}, ${feedback.locale}, ${feedback.text})
        RETURNING id
    `) as { id: string | number }[];
    if (Math.random() < 0.01) {
        await db.query(`DELETE FROM feedback_responses WHERE created_at < now() - interval '${RETENTION_DAYS} days'`);
    }
    return String(rows[0]?.id ?? "");
}

export type FeedbackQuestionSummary = {
    question: QuestionId;
    total: number;
    options: { option: string; count: number }[];
};

export type FeedbackResponse = {
    id: string;
    createdAt: string;
    question: QuestionId;
    option: string;
    tool: string;
    locale: string;
    text: string | null;
};

export type FeedbackData = {
    total: number;
    last7Days: number;
    withText: number;
    questions: FeedbackQuestionSummary[];
    tools: { name: string; count: number }[];
    locales: { name: string; count: number }[];
    /** The newest `ADMIN_RESPONSE_LIMIT` answers, newest first. */
    responses: FeedbackResponse[];
    /** Last 30 days, from analytics events: how often the question was shown, answered, skipped. */
    funnel: { shown: number; answered: number; skipped: number } | null;
};

async function readFunnel(env: string): Promise<FeedbackData["funnel"]> {
    try {
        const rows = (await getSql()`
            SELECT name, count(*)::int AS count FROM analytics_events
            WHERE env = ${env} AND name IN ('feedback_shown', 'feedback_answered', 'feedback_skipped')
              AND occurred_at >= now() - interval '30 days'
            GROUP BY name
        `) as { name: string; count: number }[];
        const count = (name: string) => rows.find((row) => row.name === name)?.count ?? 0;
        return { shown: count("feedback_shown"), answered: count("feedback_answered"), skipped: count("feedback_skipped") };
    } catch {
        // The analytics table may not exist yet; the rest of the tab still loads.
        return null;
    }
}

/** Everything the admin "Geri bildirim" tab shows, for this deployment environment. */
export async function getFeedbackData(): Promise<FeedbackData> {
    await ensureSchema();
    const db = getSql();
    const env = feedbackEnv();

    const [totals, byOption, byTool, byLocale, responses, funnel] = await Promise.all([
        db`
            SELECT count(*)::int AS total,
                   count(*) FILTER (WHERE created_at >= now() - interval '7 days')::int AS last7,
                   count(text)::int AS with_text
            FROM feedback_responses WHERE env = ${env}
        `.then((rows) => rows as { total: number; last7: number; with_text: number }[]),
        db`
            SELECT question, option, count(*)::int AS count
            FROM feedback_responses WHERE env = ${env}
            GROUP BY question, option
        `.then((rows) => rows as { question: string; option: string; count: number }[]),
        db`
            SELECT tool AS name, count(*)::int AS count
            FROM feedback_responses WHERE env = ${env}
            GROUP BY tool ORDER BY count DESC
        `.then((rows) => rows as { name: string; count: number }[]),
        db`
            SELECT locale AS name, count(*)::int AS count
            FROM feedback_responses WHERE env = ${env}
            GROUP BY locale ORDER BY count DESC
        `.then((rows) => rows as { name: string; count: number }[]),
        db`
            SELECT id, created_at, question, option, tool, locale, text
            FROM feedback_responses WHERE env = ${env}
            ORDER BY created_at DESC, id DESC LIMIT ${ADMIN_RESPONSE_LIMIT}
        `.then((rows) => rows as { id: string | number; created_at: string | Date; question: string; option: string; tool: string; locale: string; text: string | null }[]),
        readFunnel(env),
    ]);

    const questions = (Object.keys(QUESTIONS) as QuestionId[]).map((question) => {
        const known = QUESTIONS[question] as readonly string[];
        const rows = byOption.filter((row) => row.question === question);
        // Retired options (e.g. `instagram`) stay listed while old answers still carry them.
        const retired = rows.map((row) => row.option).filter((option) => !known.includes(option));
        const options = [...known, ...new Set(retired)]
            .map((option) => ({ option, count: rows.find((row) => row.option === option)?.count ?? 0 }))
            .sort((a, b) => b.count - a.count);
        return { question, total: rows.reduce((sum, row) => sum + row.count, 0), options };
    });

    return {
        total: totals[0]?.total ?? 0,
        last7Days: totals[0]?.last7 ?? 0,
        withText: totals[0]?.with_text ?? 0,
        questions,
        tools: byTool,
        locales: byLocale,
        responses: responses.map((row) => ({
            id: String(row.id),
            createdAt: new Date(row.created_at).toISOString(),
            question: row.question as QuestionId,
            option: row.option,
            tool: row.tool,
            locale: row.locale,
            text: row.text,
        })),
        funnel,
    };
}
