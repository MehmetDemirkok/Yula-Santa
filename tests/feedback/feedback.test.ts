import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { locales } from "../../i18n/config";
import { ALL_OPTIONS, hasOptionLabel, optionLabel, QUESTION_LABELS } from "../../lib/feedback/labels";
import { OPTION_EMOJI, MAX_TEXT_LENGTH, QUESTIONS, QUESTIONS_PER_DRAW, ROTATION, cleanFeedbackText, optionEmoji, parseFeedbackPayload } from "../../lib/feedback/questions";
import {
    ASK_INTERVAL_DAYS,
    BACKOFF_DAYS,
    EMPTY_STATE,
    FIRST_ASK_DRAW,
    SKIPS_BEFORE_BACKOFF,
    parseFeedbackState,
    planDraw,
    recordAnswer,
    recordSkip,
    type FeedbackState,
} from "../../lib/feedback/schedule";
import { buildFeedbackEmail } from "../../lib/feedback/notify";

const DAY = 86_400_000;
const T0 = 1_800_000_000_000;
const fresh = (): FeedbackState => ({ ...EMPTY_STATE, answered: [] });

describe("parseFeedbackPayload", () => {
    const base = { question: "use_case", option: "youtube", tool: "secret_santa", locale: "tr" };

    it("accepts a known question, option, tool and locale", () => {
        assert.deepEqual(parseFeedbackPayload(base, locales), { ...base, text: null });
    });

    it("rejects unknown ids and an option from another question", () => {
        assert.equal(parseFeedbackPayload({ ...base, question: "nope" }, locales), null);
        assert.equal(parseFeedbackPayload({ ...base, option: "google" }, locales), null);
        assert.equal(parseFeedbackPayload({ ...base, tool: "dice" }, locales), null);
        assert.equal(parseFeedbackPayload({ ...base, tool: "raffle" }, locales), null);
        assert.equal(parseFeedbackPayload({ ...base, locale: "xx" }, locales), null);
        assert.equal(parseFeedbackPayload({ ...base, question: "__proto__" }, locales), null);
        assert.equal(parseFeedbackPayload(null, locales), null);
    });

    it("keeps a trimmed, capped note", () => {
        const parsed = parseFeedbackPayload({ ...base, option: "other", text: `  ${"a".repeat(MAX_TEXT_LENGTH + 50)}  ` }, locales);
        assert.equal(parsed?.text?.length, MAX_TEXT_LENGTH);
    });

    it("requires text for the footer suggestion form", () => {
        const suggestion = { question: "suggestion", option: "other", tool: "site", locale: "en" };
        assert.equal(parseFeedbackPayload(suggestion, locales), null);
        assert.equal(parseFeedbackPayload({ ...suggestion, text: "   " }, locales), null);
        assert.equal(parseFeedbackPayload({ ...suggestion, text: "Add Instagram" }, locales)?.text, "Add Instagram");
    });
});

describe("use_case \"I have another idea\"", () => {
    it("is the only free-text option and replaces the retired Instagram one", () => {
        assert.deepEqual(QUESTIONS.use_case.filter((option) => option === "other"), ["other"]);
        assert.equal(parseFeedbackPayload({ question: "use_case", option: "instagram", tool: "secret_santa", locale: "tr" }, locales), null);
        assert.ok(hasOptionLabel("instagram"));
        assert.equal(optionEmoji("use_case", "other"), "💡");
        assert.equal(optionEmoji("source", "other"), OPTION_EMOJI.other);
    });

    it("has its note copy in every locale", () => {
        for (const locale of locales) {
            const messages = JSON.parse(readFileSync(join(process.cwd(), "messages", `${locale}.json`), "utf8"));
            assert.ok(messages.feedback.idea?.title && messages.feedback.idea?.placeholder, locale);
            assert.equal(messages.feedback.questions.use_case.options.idea, undefined, locale);
        }
    });
});

describe("cleanFeedbackText", () => {
    it("drops control characters and collapses blank lines", () => {
        assert.equal(cleanFeedbackText("a\u0000b\u0007c"), "abc");
        assert.equal(cleanFeedbackText("one\n\n\n\n\ntwo"), "one\n\ntwo");
        assert.equal(cleanFeedbackText(42), null);
        assert.equal(cleanFeedbackText(""), null);
    });
});

describe("planDraw", () => {
    it("asks one survey question on the very first draw", () => {
        const { state, questions } = planDraw(fresh(), T0);
        assert.equal(FIRST_ASK_DRAW, 1);
        assert.equal(QUESTIONS_PER_DRAW, 1);
        assert.deepEqual(questions, ROTATION.slice(0, 1));
        assert.equal(state.draws, 1);
        assert.equal(state.lastShownAt, T0);
    });

    it("asks the remaining questions on following draws, one at a time", () => {
        assert.equal(ASK_INTERVAL_DAYS, 0);
        let state = fresh();
        const asked: string[] = [];
        for (let i = 0; i < ROTATION.length; i++) {
            const plan = planDraw(state, T0 + i);
            if (plan.questions.length === 0) break;
            asked.push(...plan.questions);
            state = plan.questions.reduce((s, question) => recordAnswer(s, question), plan.state);
        }
        assert.deepEqual(asked, [...ROTATION]);
    });

    it("repeats skipped questions on the next draw", () => {
        let { state, questions } = planDraw(fresh(), T0);
        state = recordSkip(state);
        ({ questions } = planDraw(state, T0 + 1));
        assert.deepEqual(questions, ROTATION.slice(0, 1));
    });

    it(`pauses ${BACKOFF_DAYS} day(s) after ${SKIPS_BEFORE_BACKOFF} skips in a row`, () => {
        let state: FeedbackState = { ...fresh(), draws: 5, lastShownAt: T0 };
        for (let i = 0; i < SKIPS_BEFORE_BACKOFF - 1; i++) state = recordSkip(state);
        assert.ok(planDraw(state, T0 + 1).questions.length > 0, "not yet backing off");
        state = recordSkip(state);
        assert.equal(planDraw(state, T0 + BACKOFF_DAYS * DAY - 1).questions.length, 0);
        assert.ok(planDraw(state, T0 + BACKOFF_DAYS * DAY).questions.length > 0);
        assert.equal(recordAnswer(state, ROTATION[0]).skipsInRow, 0);
    });

    it("stops for good once every question is answered", () => {
        let state: FeedbackState = { ...fresh(), draws: 10 };
        for (const id of ROTATION) state = recordAnswer(state, id);
        assert.equal(planDraw(state, T0 + 365 * DAY).questions.length, 0);
    });

    it("treats a clock set backwards as just shown", () => {
        const state: FeedbackState = { ...fresh(), draws: 5, lastShownAt: T0 };
        assert.equal(planDraw(state, T0 - DAY).questions.length, 0);
    });
});

describe("parseFeedbackState", () => {
    it("survives junk and drops unknown question ids", () => {
        assert.deepEqual(parseFeedbackState("{not json"), fresh());
        assert.deepEqual(parseFeedbackState(null), fresh());
        const parsed = parseFeedbackState(JSON.stringify({ draws: 3.7, answered: ["site_feedback", "site_feedback", "hack", "next_feature", "suggestion"], skipsInRow: -2 }));
        assert.deepEqual(parsed, { draws: 3, lastShownAt: null, answered: ["site_feedback"], skipsInRow: 0 });
    });
});

describe("question copy", () => {
    it("has an emoji and an admin label for every option, and a label for every question", () => {
        for (const option of ALL_OPTIONS) {
            assert.ok(OPTION_EMOJI[option], `emoji for ${option}`);
            assert.ok(hasOptionLabel(option), `label for ${option}`);
        }
        for (const question of Object.keys(QUESTIONS)) assert.ok(QUESTION_LABELS[question as keyof typeof QUESTIONS]);
    });

    it("uses the active question's \"other\" wording in the admin panel", () => {
        assert.deepEqual(ROTATION, ["site_feedback"]);
        assert.equal(optionLabel("site_feedback", "other"), "Başka bir fikrim var");
        assert.equal(optionEmoji("site_feedback", "other"), "💡");
    });

    it("has every rotation question and option translated in every locale", () => {
        for (const locale of locales) {
            const messages = JSON.parse(readFileSync(join(process.cwd(), "messages", `${locale}.json`), "utf8"));
            for (const question of ROTATION) {
                const copy = messages.feedback.questions[question];
                assert.ok(copy?.title, `${locale} ${question} title`);
                for (const option of QUESTIONS[question]) assert.ok(copy.options[option], `${locale} ${question}.${option}`);
            }
        }
    });
});

describe("buildFeedbackEmail", () => {
    it("escapes the note in HTML and keeps it intact in plain text", () => {
        const mail = buildFeedbackEmail(
            { question: "site_feedback", option: "other", tool: "secret_santa", locale: "tr", text: "<script>alert(1)</script> & logo" },
            "42"
        );
        assert.ok(!mail.html.includes("<script>"));
        assert.ok(mail.html.includes("&lt;script&gt;"));
        assert.ok(mail.text.includes("“<script>alert(1)</script> & logo”"));
        assert.ok(mail.subject.startsWith("💬"));
        assert.ok(mail.html.includes('dir="auto"'));
        assert.match(mail.idempotencyKey, /^feedback\/.+\/42$/);
    });
});

describe("foldForSearch (admin table search)", () => {
    it("treats i, ı, I and İ as the same letter", async () => {
        const { foldForSearch } = await import("../../components/admin/FeedbackTable");
        assert.ok(foldForSearch("Instagram yorum çekilişi").includes(foldForSearch("instagram")));
        assert.ok(foldForSearch("ISPARTA").includes(foldForSearch("ısparta")));
        assert.ok(foldForSearch("İstanbul").includes(foldForSearch("istanbul")));
        assert.ok(foldForSearch("Çekiliş").includes(foldForSearch("ÇEKİLİŞ")));
    });
});
