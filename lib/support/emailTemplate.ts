/**
 * Owner's "new support request" e-mail. Pure, so it can be tested.
 *
 * Table layout with inline styles for Gmail/Outlook; a <style> block adds a
 * dark variant for clients honouring prefers-color-scheme (Apple Mail, iOS).
 * Every user-provided field is escaped and rendered with dir="auto".
 */
import { SITE_URL } from "@/lib/constants";
import type { CleanSupportRequest } from "./request";

const escapeHtml = (value: string) =>
    value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const timeFormat = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
});

export type SupportEmail = { subject: string; html: string; text: string };

export function renderSupportEmail(request: CleanSupportRequest, now: Date = new Date()): SupportEmail {
    const safeName = request.name.replace(/[\r\n]+/g, " ").trim();
    const subject = `YulaSanta Destek Talebi - ${safeName}`;
    const when = timeFormat.format(now);
    const e = escapeHtml;
    const replySubject = `Re: ${subject}`;
    const replyHref = `mailto:${encodeURIComponent(request.email)}?subject=${encodeURIComponent(replySubject)}`;
    const telDigits = request.phone ? request.phone.replace(/[^\d+]/g, "") : "";
    const phoneHtml = request.phone
        ? `<a href="tel:${e(telDigits)}" style="color:#b61722;text-decoration:none;font-weight:600">${e(request.phone)}</a>`
        : `<span class="ys-muted" style="color:#9ca3af">Belirtilmedi</span>`;

    const fieldRow = (label: string, valueHtml: string, last = false) => `
        <tr>
          <td style="padding:13px 0 ${last ? "4px" : "13px"};${last ? "" : "border-bottom:1px solid #f0eee9;"}" class="ys-row">
            <div class="ys-muted" style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.7px;color:#9ca3af;margin-bottom:4px">${e(label)}</div>
            <div class="ys-ink" style="font-size:15px;line-height:1.45;color:#111827;font-weight:600;word-break:break-word" dir="auto">${valueHtml}</div>
          </td>
        </tr>`;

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
    .ys-context { background:#1f2026 !important; border-color:#2f3037 !important; }
    .ys-row { border-color:#2a2b31 !important; }
    .ys-kicker { background:#3a1418 !important; color:#ff8a8a !important; }
  }
  @media (max-width:520px) { .ys-pad { padding-left:20px !important; padding-right:20px !important; } }
</style>
</head>
<body class="ys-bg" style="margin:0;padding:0;background:#f6f4ef;font-family:Inter,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${e(request.name)} — ${e(request.message.replace(/\s+/g, " ").slice(0, 80))}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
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
      <span class="ys-kicker" style="display:inline-block;padding:6px 12px;border-radius:999px;background:#fdecee;color:#b61722;font-size:12px;font-weight:700;letter-spacing:0.2px">🎧 Yeni destek talebi</span>
      <h1 class="ys-ink" style="margin:14px 0 6px;font-size:24px;line-height:1.25;font-weight:800;color:#111827;letter-spacing:-0.4px">Destek talebi geldi</h1>
      <p class="ys-muted" style="margin:0;font-size:15px;line-height:1.55;color:#6b7280">Destek formundan yeni bir mesaj var. Yanıtlamak için doğrudan bu e-postayı yanıtlayabilirsin; yanıt adresi gönderenin e-posta adresine ayarlandı.</p>
    </td></tr>

    <tr><td class="ys-pad" style="padding:20px 32px 8px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="ys-context" style="background:#f9fafb;border:1px solid #eef0f3;border-radius:14px">
        <tr><td style="padding:8px 18px 10px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${fieldRow("Ad Soyad", e(request.name))}
            ${fieldRow("E-posta", `<a href="mailto:${e(request.email)}" style="color:#b61722;text-decoration:none;font-weight:600">${e(request.email)}</a>`)}
            ${fieldRow("Telefon", phoneHtml)}
            ${fieldRow("Tarih", e(when), true)}
          </table>
        </td></tr>
      </table>
    </td></tr>

    <tr><td class="ys-pad" style="padding:16px 32px 8px">
      <div class="ys-muted" style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.7px;color:#9ca3af;margin-bottom:8px">Mesaj</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="ys-quote" style="background:#fff6f6;border-left:4px solid #b61722;border-radius:14px">
        <tr><td style="padding:16px 20px 18px">
          <div class="ys-quote-text" dir="auto" style="font-size:17px;line-height:1.65;color:#1f2937;white-space:pre-wrap;word-break:break-word">${e(request.message)}</div>
        </td></tr>
      </table>
    </td></tr>

    <tr><td class="ys-pad" style="padding:20px 32px 30px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="border-radius:12px;background:#b61722">
          <a href="${e(replyHref)}" style="display:inline-block;padding:14px 22px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px">E-posta ile yanıtla &rarr;</a>
        </td>
      </tr></table>
    </td></tr>

    <tr><td class="ys-pad" style="padding:18px 32px 22px;border-top:1px solid #f0eee9">
      <p class="ys-muted" style="margin:0;font-size:12px;line-height:1.6;color:#9ca3af">Bu e-posta YulaSanta destek formu üzerinden gönderildi. Yanıtlamak için bu e-postayı yanıtlaman yeterli; istek sadece bu e-postada tutulur, ayrıca veritabanına kaydedilmez.</p>
    </td></tr>
  </table>

  <p class="ys-muted" style="margin:18px 0 0;font-size:12px;color:#9ca3af">YulaSanta · <a href="${SITE_URL}" style="color:#9ca3af">yulasanta.com.tr</a></p>

</td></tr>
</table>
</body>
</html>`;

    const text = [
        "YulaSanta Destek Talebi",
        "",
        `Ad Soyad: ${request.name}`,
        `E-posta: ${request.email}`,
        `Telefon: ${request.phone ?? "Belirtilmedi"}`,
        `Tarih: ${when}`,
        "",
        "Mesaj:",
        request.message,
        "",
        `Yanıtlamak için bu e-postayı yanıtlayabilir veya ${request.email} adresine yazabilirsin.`,
        replyHref,
    ].join("\n");

    return { subject, html, text };
}
