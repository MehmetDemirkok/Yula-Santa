/**
 * The owner's "new feedback" e-mail. Pure, so it can be tested.
 *
 * Table layout with inline styles for Gmail/Outlook; a <style> block adds a dark
 * variant for clients that honour prefers-color-scheme (Apple Mail, iOS Mail).
 * The note is user text: it is always escaped and shown with dir="auto".
 */
import { SITE_URL } from "@/lib/constants";
import type { CleanFeedback } from "./questions";
import { optionEmoji } from "./questions";
import { QUESTION_LABELS, optionLabel, toolLabel } from "./labels";

const escapeHtml = (value: string) =>
    value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const TOOL_EMOJI: Record<string, string> = {
    raffle: "🎟️",
    youtube: "▶️",
    secret_santa: "🎅",
    wheel: "🎡",
    team_generator: "👥",
    short_straw: "🥢",
    tombala: "🎱",
    site: "💌",
};

const LANGUAGES: Record<string, [string, string]> = {
    tr: ["🇹🇷", "Türkçe"],
    en: ["🇬🇧", "İngilizce"],
    de: ["🇩🇪", "Almanca"],
    fr: ["🇫🇷", "Fransızca"],
    es: ["🇪🇸", "İspanyolca"],
    it: ["🇮🇹", "İtalyanca"],
    pt: ["🇵🇹", "Portekizce"],
    ru: ["🇷🇺", "Rusça"],
    ar: ["🇸🇦", "Arapça"],
    ja: ["🇯🇵", "Japonca"],
    ko: ["🇰🇷", "Korece"],
    zh: ["🇨🇳", "Çince"],
};

const timeFormat = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
});

export type FeedbackEmail = { subject: string; html: string; text: string };

export function renderFeedbackEmail(feedback: CleanFeedback & { text: string }, now: Date = new Date()): FeedbackEmail {
    const isSuggestion = feedback.question === "suggestion";
    const tool = toolLabel(feedback.tool);
    const toolEmoji = TOOL_EMOJI[feedback.tool] ?? "✨";
    const [flag, language] = LANGUAGES[feedback.locale] ?? ["🌐", feedback.locale];
    const when = timeFormat.format(now);
    const question = QUESTION_LABELS[feedback.question];
    const option = optionLabel(feedback.question, feedback.option);
    const choiceEmoji = optionEmoji(feedback.question, feedback.option) ?? "✍️";

    const oneLine = feedback.text.replace(/\s+/g, " ").trim();
    const preview = oneLine.length > 60 ? `${oneLine.slice(0, 60)}…` : oneLine;
    const subject = isSuggestion ? `💡 Yeni öneri: ${preview}` : `💬 Yeni geri bildirim (${tool}): ${preview}`;

    const kicker = isSuggestion ? "💡 Yeni öneri" : "💬 Yeni geri bildirim";
    const heading = isSuggestion ? "Bir ziyaretçi sana öneri yazdı" : "Bir kullanıcı çekilişten sonra not bıraktı";
    const intro = isSuggestion
        ? "Sayfanın altındaki “Öneri / istek gönder” formundan geldi."
        : `“${question}” sorusunda “${option}” seçip bunu yazdı:`;
    const adminUrl = `${SITE_URL}/admin`;
    const e = escapeHtml;

    const chip = (emoji: string, label: string) =>
        `<span class="ys-chip" style="display:inline-block;margin:0 6px 8px 0;padding:7px 12px;border-radius:999px;background:#f3f4f6;border:1px solid #e5e7eb;font-size:13px;line-height:1.1;color:#374151;white-space:nowrap">${emoji}&nbsp; ${e(label)}</span>`;

    const html = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${e(subject)}</title>
<style>
  @media (prefers-color-scheme: dark) {
    .ys-bg { background:#0f1013 !important; }
    .ys-card { background:#1a1b1f !important; border-color:#2a2b31 !important; }
    .ys-ink { color:#f1f2f3 !important; }
    .ys-muted { color:#9a9ba1 !important; }
    .ys-quote { background:#24161a !important; border-color:#e84040 !important; }
    .ys-quote-text { color:#f7e9ea !important; }
    .ys-chip { background:#24252b !important; border-color:#34353c !important; color:#d4d5d9 !important; }
    .ys-context { background:#1f2026 !important; border-color:#2f3037 !important; }
    .ys-divider { border-color:#2a2b31 !important; }
    .ys-kicker { background:#3a1418 !important; color:#ff8a8a !important; }
  }
  @media (max-width:520px) { .ys-pad { padding-left:20px !important; padding-right:20px !important; } }
</style>
</head>
<body class="ys-bg" style="margin:0;padding:0;background:#f6f4ef;font-family:Inter,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${e(preview)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="ys-bg" style="background:#f6f4ef">
<tr><td align="center" style="padding:32px 12px">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
    <tr><td style="padding:0 4px 16px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="padding-right:10px"><img src="${SITE_URL}/icon.png" width="36" height="36" alt="" style="display:block;border-radius:10px"></td>
        <td class="ys-ink" style="font-size:20px;font-weight:800;color:#111827;letter-spacing:-0.3px">Yula<span style="color:#b61722">Santa</span></td>
      </tr></table>
    </td></tr>
  </table>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="ys-card" style="max-width:560px;background:#ffffff;border:1px solid #ece9e2;border-radius:20px;overflow:hidden">
    <tr><td style="height:5px;line-height:5px;font-size:0;background:#b61722;background-image:linear-gradient(90deg,#b61722,#e09600,#4f46e5)">&nbsp;</td></tr>

    <tr><td class="ys-pad" style="padding:28px 32px 4px">
      <span class="ys-kicker" style="display:inline-block;padding:6px 12px;border-radius:999px;background:#fdecee;color:#b61722;font-size:12px;font-weight:700;letter-spacing:0.2px">${kicker}</span>
      <h1 class="ys-ink" style="margin:14px 0 6px;font-size:24px;line-height:1.25;font-weight:800;color:#111827;letter-spacing:-0.4px">${heading}</h1>
      <p class="ys-muted" style="margin:0;font-size:15px;line-height:1.55;color:#6b7280">${e(intro)}</p>
    </td></tr>

    <tr><td class="ys-pad" style="padding:20px 32px 8px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="ys-quote" style="background:#fff6f6;border-left:4px solid #b61722;border-radius:14px">
        <tr><td style="padding:18px 22px 20px">
          <div style="font-size:40px;line-height:28px;height:24px;color:#b61722;font-family:Georgia,serif">&ldquo;</div>
          <div class="ys-quote-text" dir="auto" style="font-size:18px;line-height:1.6;color:#1f2937;white-space:pre-wrap;word-break:break-word">${e(feedback.text)}</div>
        </td></tr>
      </table>
    </td></tr>

    <tr><td class="ys-pad" style="padding:14px 32px 0">
      ${chip(toolEmoji, tool)}${chip(flag, language)}${chip("🕒", when)}
    </td></tr>

    ${isSuggestion ? "" : `<tr><td class="ys-pad" style="padding:14px 32px 4px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="ys-context" style="background:#f9fafb;border:1px solid #eef0f3;border-radius:14px">
        <tr><td style="padding:14px 18px">
          <div class="ys-muted" style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.6px;color:#9ca3af">Sorulan soru</div>
          <div class="ys-ink" style="margin-top:4px;font-size:15px;font-weight:600;color:#111827">${e(question)}</div>
          <div class="ys-muted" style="margin-top:6px;font-size:14px;color:#4b5563">${choiceEmoji}&nbsp; ${e(option)}</div>
        </td></tr>
      </table>
    </td></tr>`}

    <tr><td class="ys-pad" style="padding:22px 32px 30px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="border-radius:12px;background:#b61722">
          <a href="${adminUrl}" style="display:inline-block;padding:14px 22px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px">Tüm geri bildirimleri gör &rarr;</a>
        </td>
      </tr></table>
    </td></tr>

    <tr><td class="ys-pad ys-divider" style="padding:18px 32px 22px;border-top:1px solid #f0eee9">
      <p class="ys-muted" style="margin:0;font-size:12px;line-height:1.6;color:#9ca3af">Cevaplar anonimdir: kimin yazdığını bilmiyoruz, bu yüzden bu maile yanıt verilemez. Yalnızca yazılı notlar mail olarak gelir; seçmeli cevapların hepsi panelde.</p>
    </td></tr>
  </table>

  <p class="ys-muted" style="margin:18px 0 0;font-size:12px;color:#9ca3af">YulaSanta · <a href="${SITE_URL}" style="color:#9ca3af">yulasanta.com.tr</a></p>

</td></tr>
</table>
</body>
</html>`;

    const text = [
        `${kicker} — ${heading}`,
        "",
        intro,
        "",
        `“${feedback.text}”`,
        "",
        `${toolEmoji} ${tool} · ${flag} ${language} · 🕒 ${when}`,
        ...(isSuggestion ? [] : [`Soru: ${question}`, `Seçim: ${option}`]),
        "",
        `Tüm geri bildirimler: ${adminUrl}`,
    ].join("\n");

    return { subject, html, text };
}
