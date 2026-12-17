import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { encode } from "next-auth/jwt";

const BASE = process.env.TOMBALA_API_BASE ?? "http://localhost:3000";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const secret = process.env.AUTH_SECRET ?? "";
if (!secret) throw new Error("AUTH_SECRET is required");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

class Cdp {
    private ws: WebSocket;
    private nextId = 1;
    private pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: unknown) => void }>();

    constructor(url: string) {
        this.ws = new WebSocket(url);
        this.ws.addEventListener("message", (event) => {
            const message = JSON.parse(String(event.data)) as {
                id?: number;
                result?: unknown;
                error?: { message?: string };
            };
            if (typeof message.id !== "number") return;
            const entry = this.pending.get(message.id);
            if (!entry) return;
            this.pending.delete(message.id);
            if (message.error) entry.reject(new Error(message.error.message ?? "CDP error"));
            else entry.resolve(message.result);
        });
    }

    async open() {
        if (this.ws.readyState === WebSocket.OPEN) return;
        await new Promise<void>((resolve, reject) => {
            this.ws.addEventListener("open", () => resolve(), { once: true });
            this.ws.addEventListener("error", () => reject(new Error("CDP socket error")), { once: true });
        });
    }

    send<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}): Promise<T> {
        const id = this.nextId++;
        return new Promise<T>((resolve, reject) => {
            this.pending.set(id, { resolve: (v) => resolve(v as T), reject });
            this.ws.send(JSON.stringify({ id, method, params }));
        });
    }

    async eval<T = unknown>(expression: string): Promise<T> {
        const result = await this.send<{
            result?: { value?: T };
            exceptionDetails?: { exception?: { description?: string } };
        }>("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
        if (result.exceptionDetails) {
            throw new Error(result.exceptionDetails.exception?.description ?? "eval failed");
        }
        return result.result?.value as T;
    }

    close() {
        this.ws.close();
    }
}

async function cookieFor(email: string, name: string) {
    const now = Math.floor(Date.now() / 1000);
    const jwt = await encode({
        secret,
        salt: "authjs.session-token",
        token: {
            sub: email,
            email,
            name,
            provider: "google",
            emailVerified: true,
            authAt: now,
            memberSeenAt: now,
        },
    });
    return jwt;
}

async function launchChrome(port: number, profileDir: string): Promise<ChildProcess> {
    const child = spawn(
        CHROME,
        [
            "--headless=new",
            "--disable-gpu",
            "--no-first-run",
            "--no-default-browser-check",
            `--remote-debugging-port=${port}`,
            `--user-data-dir=${profileDir}`,
            "about:blank",
        ],
        { stdio: "ignore" },
    );
    for (let i = 0; i < 60; i++) {
        try {
            const response = await fetch(`http://127.0.0.1:${port}/json/list`);
            if (response.ok) return child;
        } catch {
            /* not ready */
        }
        await sleep(150);
    }
    child.kill();
    throw new Error(`Chrome on port ${port} did not start`);
}

async function openPage(port: number, jwt: string): Promise<Cdp> {
    const list = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as {
        type: string;
        webSocketDebuggerUrl: string;
    }[];
    const page = list.find((target) => target.type === "page");
    if (!page) throw new Error("No page target");
    const cdp = new Cdp(page.webSocketDebuggerUrl);
    await cdp.open();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");
    await cdp.send("Network.setCookie", {
        name: "authjs.session-token",
        value: jwt,
        url: BASE,
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
    });
    return cdp;
}

async function waitFor(cdp: Cdp, expression: string, label: string, timeout = 20000): Promise<void> {
    const start = Date.now();
    while (Date.now() - start < timeout) {
        try {
            const value = await cdp.eval<boolean>(expression);
            if (value) return;
        } catch {
            /* navigating */
        }
        await sleep(200);
    }
    const text = await cdp.eval<string>("document.body?.innerText?.slice(0, 1200) ?? ''").catch(() => "");
    throw new Error(`Timed out waiting for ${label}. Page text:\n${text}`);
}

const clickButton = (text: string) => `(() => {
  const normalized = (v) => (v || "").replace(/\\s+/g, " ").trim();
  const buttons = [...document.querySelectorAll("button")].filter((el) => el.offsetParent !== null);
  const el = buttons.find((button) => normalized(button.textContent).includes(${JSON.stringify(text)}));
  if (!el || el.disabled) return false;
  el.click();
  return true;
})()`;

const fillInput = (selector: string, value: string) => `(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  setter.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
})()`;

const hasButton = (text: string) => `(() => {
  const normalized = (v) => (v || "").replace(/\\s+/g, " ").trim();
  return [...document.querySelectorAll("button")].some(
    (el) => el.offsetParent !== null && !el.disabled && normalized(el.textContent).includes(${JSON.stringify(text)})
  );
})()`;

async function cleanupRoom(code: string, cookies: string[]) {
    if (!code) return;
    for (const cookie of cookies) {
        await fetch(`${BASE}/api/tombala/rooms/${code}`, {
            method: "DELETE",
            headers: { cookie, "x-forwarded-for": "198.51.100.240" },
        }).catch(() => undefined);
    }
}

async function main() {
    const suffix = randomUUID().slice(0, 8);
    const jwtA = await cookieFor(`tombala-ui-a-${suffix}@example.com`, "UI Ayşe");
    const jwtB = await cookieFor(`tombala-ui-b-${suffix}@example.com`, "UI Mehmet");
    const cookieHeaderA = `authjs.session-token=${jwtA}`;
    const cookieHeaderB = `authjs.session-token=${jwtB}`;
    const profileA = mkdtempSync(join(tmpdir(), "tombala-ui-a-"));
    const profileB = mkdtempSync(join(tmpdir(), "tombala-ui-b-"));
    let chromeA: ChildProcess | null = null;
    let chromeB: ChildProcess | null = null;
    let cdpA: Cdp | null = null;
    let cdpB: Cdp | null = null;
    let code = "";

    try {
        console.log("1. Launching two headless browsers");
        chromeA = await launchChrome(9331, profileA);
        chromeB = await launchChrome(9332, profileB);
        cdpA = await openPage(9331, jwtA);
        cdpB = await openPage(9332, jwtB);

        console.log("2. Opening Tombala page and Online Ekip tab in both browsers");
        await cdpA.send("Page.navigate", { url: `${BASE}/tools/tombala` });
        await cdpB.send("Page.navigate", { url: `${BASE}/tools/tombala` });
        await waitFor(cdpA, hasButton("Online Ekip"), "A online tab");
        await waitFor(cdpB, hasButton("Online Ekip"), "B online tab");
        assert.equal(await cdpA.eval(clickButton("Online Ekip")), true);
        assert.equal(await cdpB.eval(clickButton("Online Ekip")), true);
        await waitFor(cdpA, `document.body?.innerText?.includes("Ekip Kur") === true`, "A online form");
        await waitFor(cdpB, `document.body?.innerText?.includes("Ekip Kur") === true`, "B online form");

        console.log("3. A creates a team");
        assert.equal(await cdpA.eval(fillInput("#tombala-team-name", "UI Test Ekibi")), true);
        assert.equal(await cdpA.eval(clickButton("Ekip Kur")), true);
        await waitFor(cdpA, `document.body?.innerText?.includes("UI Test Ekibi") === true`, "A lobby");
        await waitFor(
            cdpA,
            `[...document.querySelectorAll("span")].some((el) => el.offsetParent !== null && /^[A-HJ-NP-Z2-9]{6}$/.test(el.textContent.trim())) === true`,
            "room code",
        );
        code = await cdpA.eval<string>(`(() => {
            const el = [...document.querySelectorAll("span")].find((node) => node.offsetParent !== null && /^[A-HJ-NP-Z2-9]{6}$/.test(node.textContent.trim()));
            return el ? el.textContent.trim() : "";
        })()`);
        console.log("   code:", code);

        console.log("4. B joins with the invite code");
        assert.equal(await cdpB.eval(fillInput("#tombala-join-code", code)), true);
        assert.equal(await cdpB.eval(clickButton("Ekibe Katıl")), true);
        await waitFor(cdpB, `document.body?.innerText?.includes("UI Test Ekibi") === true`, "B lobby");
        await waitFor(cdpA, `document.body?.innerText?.includes("2 / 8") === true`, "A sees B");
        await waitFor(cdpB, `document.body?.innerText?.includes("2 / 8") === true`, "B sees 2 members");
        await waitFor(cdpA, `document.body?.innerText?.includes("UI Mehmet") === true`, "A sees B name");

        console.log("5. Both pick different colored cards");
        const pickCard = (index: number) => `(() => {
            const buttons = [...document.querySelectorAll('button[aria-label*="renkli kartı seç"]')].filter((el) => el.offsetParent !== null && !el.disabled);
            const el = buttons[${index}];
            if (!el) return false;
            el.click();
            return true;
        })()`;
        assert.equal(await cdpA.eval(pickCard(0)), true);
        await waitFor(cdpA, `document.body?.innerText?.includes("1 / 2 seçti") === true`, "A pick");
        assert.equal(await cdpB.eval(pickCard(1)), true);
        await waitFor(cdpB, `document.body?.innerText?.includes("2 / 2 seçti") === true`, "B pick");
        await waitFor(cdpA, `document.body?.innerText?.includes("2 / 2 seçti") === true`, "A sees B pick");
        await waitFor(cdpB, `document.body?.innerText?.includes("UI Ayşe seçti") === true`, "B sees A pick");

        console.log("6. Host starts the round");
        assert.equal(await cdpA.eval(clickButton("Oyunu Başlat")), true);
        await waitFor(cdpA, `document.body?.innerText?.includes("Çekilen Sayılar") === true`, "A playing");
        await waitFor(cdpB, `document.body?.innerText?.includes("Çekilen Sayılar") === true`, "B playing");
        await waitFor(cdpA, `document.body?.innerText?.includes("Sayı Çek") === true`, "A draw button");
        await waitFor(cdpB, `document.body?.innerText?.includes("Sayı Çek") === true`, "B draw button");

        console.log("7. A draws, B sees the number via polling");
        assert.equal(await cdpA.eval(clickButton("Sayı Çek")), true);
        await waitFor(cdpA, `document.body?.innerText?.includes("1 / 90") === true`, "A called 1");
        await waitFor(cdpB, `document.body?.innerText?.includes("1 / 90") === true`, "B called 1", 12000);
        assert.equal(await cdpB.eval(clickButton("Sayı Çek")), true);
        await waitFor(cdpB, `document.body?.innerText?.includes("2 / 90") === true`, "B called 2");
        await waitFor(cdpA, `document.body?.innerText?.includes("2 / 90") === true`, "A called 2", 12000);

        console.log("8. Both cards are rendered in the playing layout");
        assert.equal(await cdpA.eval(`document.querySelectorAll('[aria-label="Tombala kartın"] article').length === 1`), true);
        assert.equal(await cdpB.eval(`document.querySelectorAll('[aria-label="Tombala kartın"] article').length === 1`), true);

        console.log("8b. Sound toggle switches between on and off");
        assert.equal(await cdpA.eval(clickButton("Ses açık")), true);
        await waitFor(cdpA, `document.body?.innerText?.includes("Ses kapalı") === true`, "sound off");
        assert.equal(await cdpA.eval(clickButton("Ses kapalı")), true);
        await waitFor(cdpA, `document.body?.innerText?.includes("Ses açık") === true`, "sound on");

        console.log("9. Leaving the team from B's browser works");
        assert.equal(await cdpB.eval(clickButton("Ekipten Ayrıl")), true);
        await waitFor(cdpA, `document.body?.innerText?.includes("1 / 8") === true`, "A sees B leave", 12000);
        await cleanupRoom(code, [cookieHeaderA, cookieHeaderB]);
        code = "";
        console.log("ALL UI ONLINE FLOW CHECKS PASSED");
    } catch (error) {
        console.error("UI ONLINE FLOW CHECK FAILED", error);
        process.exitCode = 1;
        await cleanupRoom(code, [cookieHeaderA, cookieHeaderB]);
    } finally {
        cdpA?.close();
        cdpB?.close();
        chromeA?.kill();
        chromeB?.kill();
        await sleep(400);
        for (const dir of [profileA, profileB]) {
            try {
                rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
            } catch {
                /* OS may still hold profile files briefly */
            }
        }
    }
}

void main();
