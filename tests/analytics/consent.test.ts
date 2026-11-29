import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    CONSENT_MAX_AGE_MS,
    googleCookiesToClear,
    isWithdrawal,
    migrateLegacyConsent,
    parseConsentChoice,
    serializeConsentChoice,
} from "../../lib/consent";
import { stripQueryAndHash, stripUrlToPath } from "../../lib/analytics/stripUrl";

const NOW = 1_800_000_000_000;

describe("parseConsentChoice", () => {
    it("round-trips a saved choice", () => {
        const choice = { analytics: true, ads: false, at: NOW - 1000 };
        assert.deepEqual(parseConsentChoice(serializeConsentChoice(choice), NOW), choice);
    });

    it("treats missing, malformed or partial values as no answer", () => {
        assert.equal(parseConsentChoice(null, NOW), null);
        assert.equal(parseConsentChoice("accepted", NOW), null);
        assert.equal(parseConsentChoice("{}", NOW), null);
        assert.equal(parseConsentChoice(JSON.stringify({ analytics: "yes", ads: false, at: NOW }), NOW), null);
    });

    it("expires after the maximum age, so the banner asks again", () => {
        const old = serializeConsentChoice({ analytics: true, ads: true, at: NOW - CONSENT_MAX_AGE_MS - 1 });
        assert.equal(parseConsentChoice(old, NOW), null);
    });

    it("rejects a date in the future", () => {
        const future = serializeConsentChoice({ analytics: true, ads: true, at: NOW + 3_600_000 });
        assert.equal(parseConsentChoice(future, NOW), null);
    });
});

describe("migrateLegacyConsent", () => {
    it("maps the single-button answers to both purposes", () => {
        assert.deepEqual(migrateLegacyConsent("accepted", NOW), { analytics: true, ads: true, at: NOW });
        assert.deepEqual(migrateLegacyConsent("declined", NOW), { analytics: false, ads: false, at: NOW });
        assert.equal(migrateLegacyConsent(null, NOW), null);
        assert.equal(migrateLegacyConsent("maybe", NOW), null);
    });
});

describe("isWithdrawal", () => {
    const all = { analytics: true, ads: true, at: NOW };
    it("is true only when something allowed is taken back", () => {
        assert.equal(isWithdrawal(null, { analytics: false, ads: false, at: NOW }), false);
        assert.equal(isWithdrawal(all, { analytics: true, ads: false, at: NOW }), true);
        assert.equal(isWithdrawal(all, { analytics: false, ads: true, at: NOW }), true);
        assert.equal(isWithdrawal({ analytics: false, ads: false, at: NOW }, all), false);
    });
});

describe("googleCookiesToClear", () => {
    const header = "_ga=GA1.1.1; _ga_ABC123=GS1; __gads=ID=1; __gpi=UID=1; NEXT_LOCALE=tr; plaka_player=x.y; authjs.session-token=z";
    it("picks only the cookies of the withdrawn purpose", () => {
        assert.deepEqual(googleCookiesToClear(header, { analytics: true, ads: false }), ["_ga", "_ga_ABC123"]);
        assert.deepEqual(googleCookiesToClear(header, { analytics: false, ads: true }), ["__gads", "__gpi"]);
    });
    it("never touches essential cookies", () => {
        const names = googleCookiesToClear(header, { analytics: true, ads: true });
        for (const essential of ["NEXT_LOCALE", "plaka_player", "authjs.session-token"]) {
            assert.equal(names.includes(essential), false);
        }
    });
});

describe("stripQueryAndHash", () => {
    it("keeps only origin and path", () => {
        assert.equal(stripQueryAndHash("https://www.yulasanta.com.tr/proof?d=eyJ3aW5uZXJzIjpbXX0"), "https://www.yulasanta.com.tr/proof");
        assert.equal(stripQueryAndHash("https://www.yulasanta.com.tr/s#token"), "https://www.yulasanta.com.tr/s");
        assert.equal(stripQueryAndHash("/en/raffle?x=1#y"), "/en/raffle");
    });
    it("keeps the other event fields", () => {
        assert.deepEqual(stripUrlToPath({ type: "pageview", url: "https://a.b/c?d=1" }), { type: "pageview", url: "https://a.b/c" });
    });
});
