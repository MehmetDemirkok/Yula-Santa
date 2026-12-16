import test from 'node:test';
import assert from 'node:assert/strict';

import { SUPPORT_LIMITS, cleanSupportMessage, validateSupportRequest } from '../../lib/support/request';
import { renderSupportEmail } from '../../lib/support/emailTemplate';

const BASE = {
    name: 'Asya varol',
    email: 'varolasya@icloud.com',
    phone: '5335491537',
};

test('support request requires a written message', () => {
    const blank = validateSupportRequest({ ...BASE, message: '   \n\t ' });
    assert.equal(blank.ok, false);
    if (!blank.ok) assert.equal(blank.errors.message, 'message_required');

    const empty = validateSupportRequest({});
    assert.equal(empty.ok, false);
    if (!empty.ok) {
        assert.equal(empty.errors.name, 'name_required');
        assert.equal(empty.errors.email, 'email_required');
        assert.equal(empty.errors.message, 'message_required');
    }
});

test('support request validates e-mail and optional phone', () => {
    const badEmail = validateSupportRequest({ ...BASE, email: 'not-an-email', message: 'Merhaba' });
    assert.equal(badEmail.ok, false);
    if (!badEmail.ok) assert.equal(badEmail.errors.email, 'email_invalid');

    const badPhone = validateSupportRequest({ ...BASE, phone: '123', message: 'Merhaba' });
    assert.equal(badPhone.ok, false);
    if (!badPhone.ok) assert.equal(badPhone.errors.phone, 'phone_invalid');

    const withoutPhone = validateSupportRequest({ name: '  Asya   varol  ', email: ' varolasya@icloud.com ', phone: '   ', message: '  Merhaba  ' });
    assert.equal(withoutPhone.ok, true);
    if (withoutPhone.ok) {
        assert.deepEqual(withoutPhone.request, {
            name: 'Asya varol',
            email: 'varolasya@icloud.com',
            phone: null,
            message: 'Merhaba',
        });
    }
});

test('support message keeps line breaks and enforces its limit', () => {
    assert.equal(cleanSupportMessage('Merhaba,\r\n\r\n\r\nNasılsınız?  '), 'Merhaba,\n\nNasılsınız?');

    const tooLong = validateSupportRequest({ ...BASE, message: 'a'.repeat(SUPPORT_LIMITS.message + 1) });
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.errors.message, 'message_too_long');

    const trimmed = validateSupportRequest({ ...BASE, message: `  ${'a'.repeat(SUPPORT_LIMITS.message)}  ` });
    assert.equal(trimmed.ok, true);
});

test('support email shows every field and escapes user HTML', () => {
    const request = {
        name: 'Asya <varol>',
        email: 'varolasya@icloud.com',
        phone: '5335491537',
        message: 'Merhaba,\n<script>alert(1)</script>',
    };
    const mail = renderSupportEmail(request, new Date('2026-12-16T10:00:00Z'));

    assert.match(mail.subject, /YulaSanta Destek Talebi - Asya/);
    assert.ok(mail.html.includes('varolasya@icloud.com'));
    assert.ok(mail.html.includes('5335491537'));
    assert.ok(mail.html.includes('Asya &lt;varol&gt;'));
    assert.ok(mail.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(!mail.html.includes('<script>alert(1)</script>'));
    assert.ok(mail.text.includes('Mesaj:'));
    assert.ok(mail.text.includes('Merhaba,\n<script>alert(1)</script>'));
    assert.ok(mail.text.includes('Telefon: 5335491537'));

    const noPhone = renderSupportEmail({ ...request, phone: null }, new Date('2026-12-16T10:00:00Z'));
    assert.ok(noPhone.text.includes('Telefon: Belirtilmedi'));
});
