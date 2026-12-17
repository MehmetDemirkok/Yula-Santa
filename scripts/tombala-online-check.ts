import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
    createRoom,
    joinRoom,
    startRoom,
    pickRoomCard,
    drawRoomNumber,
    leaveRoom,
    getRoomView,
} from "@/lib/tombala/store";
import { TombalaRoomError } from "@/lib/tombala/rooms";
import { TOMBALA_CARD_THEMES } from "@/lib/tombala/themes";

const POOL_SIZE = TOMBALA_CARD_THEMES.length;

const suffix = randomUUID().slice(0, 8);
const ownerA = `tmb_test_a_${suffix}`;
const ownerB = `tmb_test_b_${suffix}`;
const ownerC = `tmb_test_c_${suffix}`;
let code = "";

const expectError = async (fn: () => Promise<unknown>, expected: string) => {
    try {
        await fn();
        assert.fail(`expected ${expected}`);
    } catch (error) {
        assert.ok(error instanceof TombalaRoomError, `expected TombalaRoomError, got ${String(error)}`);
        assert.equal(error.code, expected);
    }
};

async function main() {
try {
    console.log("1. createRoom");
    const created = await createRoom(ownerA, "Ayşe", "Test Ekibi");
    code = created.code;
    assert.equal(created.status, "lobby");
    assert.equal(created.teamName, "Test Ekibi");
    assert.equal(created.players.length, 1);
    assert.equal(created.players[0].isHost, true);
    assert.equal(created.pool?.length, POOL_SIZE);
    assert.equal(created.myCard, null);
    console.log("   room", code, "pool", created.pool?.length);

    console.log("2. joinRoom");
    const joined = await joinRoom(ownerB, "Mehmet", code.toLowerCase());
    assert.equal(joined.players.length, 2);
    assert.equal(joined.players.find((p) => p.isMe)?.isHost, false);
    assert.equal(joined.pool?.length, POOL_SIZE);
    await expectError(() => joinRoom(ownerC, "Yabancı", "XXXXXX"), "not_found");
    console.log("   players", joined.players.map((p) => `${p.name}${p.isHost ? "*" : ""}`).join(", "));

    console.log("3. pickRoomCard + conflict");
    const pickedA = await pickRoomCard(ownerA, code, 0);
    assert.equal(pickedA.myPick, 0);
    assert.equal(pickedA.pool?.[0].takenByMe, true);
    assert.equal(pickedA.pool?.[0].takenBy, "Ayşe");
    const viewB = await getRoomView(ownerB, code);
    assert.equal(viewB.pool?.[0].takenBy, "Ayşe");
    assert.equal(viewB.pool?.[0].takenByMe, false);
    await expectError(() => pickRoomCard(ownerB, code, 0), "taken");
    const pickedB = await pickRoomCard(ownerB, code, 1);
    assert.equal(pickedB.myPick, 1);
    const repickA = await pickRoomCard(ownerA, code, 2);
    assert.equal(repickA.myPick, 2);
    assert.equal(repickA.pool?.[0].takenBy, null);
    assert.equal(repickA.pool?.[2].takenByMe, true);
    console.log("   picks ok: A=2, B=1");

    console.log("4. startRoom guards");
    await expectError(() => startRoom(ownerB, code), "not_host");
    const started = await startRoom(ownerA, code);
    assert.equal(started.status, "playing");
    assert.ok(started.myCard);
    const startedB = await getRoomView(ownerB, code);
    assert.ok(startedB.myCard);
    assert.notDeepEqual(started.myCard, startedB.myCard);
    assert.equal(started.myPick, 2);
    assert.equal(startedB.myPick, 1);
    await expectError(() => joinRoom(ownerC, "Yabancı", code), "already_started");
    await expectError(() => pickRoomCard(ownerB, code, 3), "already_started");
    console.log("   started; distinct cards dealt");

    console.log("5. drawRoomNumber");
    const afterDraw = await drawRoomNumber(ownerB, code);
    assert.equal(afterDraw.called.length, 1);
    assert.equal(afterDraw.drawnCount, 1);
    const viewAfterDraw = await getRoomView(ownerA, code);
    assert.equal(viewAfterDraw.lastNumber, afterDraw.lastNumber);
    const calledBeforeOutsider = viewAfterDraw.called.length;
    await expectError(() => drawRoomNumber(ownerC, code), "not_member");
    const afterOutsider = await getRoomView(ownerA, code);
    assert.equal(afterOutsider.called.length, calledBeforeOutsider);
    console.log("   first draw", afterDraw.lastNumber, "; outsider blocked");

    console.log("6. finish a round by drawing up to 90 numbers");
    let state = afterOutsider;
    let draws = 1;
    while (state.status === "playing" && draws < 90) {
        state = await drawRoomNumber(draws % 2 === 0 ? ownerA : ownerB, code);
        draws += 1;
    }
    assert.equal(state.status, "finished");
    assert.ok(state.winners.length >= 1);
    assert.ok(state.players.some((p) => p.cinkoCount >= 3));
    console.log("   finished after", draws, "draws; winner:", state.winners.join(", "));
    const drawAfterFinish = await drawRoomNumber(ownerA, code);
    assert.equal(drawAfterFinish.status, "finished");
    assert.equal(drawAfterFinish.called.length, state.called.length);

    console.log("7. new round from finished");
    const nextRound = await startRoom(ownerA, code);
    assert.equal(nextRound.status, "lobby");
    assert.equal(nextRound.called.length, 0);
    assert.equal(nextRound.myCard, null);
    assert.equal(nextRound.myPick, null);
    assert.equal(nextRound.pool?.length, POOL_SIZE);
    assert.ok(nextRound.pool?.every((option) => option.takenBy === null));
    console.log("   fresh lobby and card pool");

    console.log("8. leave + host handoff + cleanup");
    await leaveRoom(ownerB, code);
    const afterLeave = await getRoomView(ownerA, code);
    assert.equal(afterLeave.players.length, 1);
    assert.equal(afterLeave.players[0].isHost, true);
    await leaveRoom(ownerA, code);
    await expectError(() => getRoomView(ownerA, code), "not_found");
    console.log("   room deleted when empty");

    console.log("ALL ONLINE FLOW CHECKS PASSED");
} catch (error) {
    console.error("ONLINE FLOW CHECK FAILED", error);
    process.exitCode = 1;
    for (const owner of [ownerA, ownerB, ownerC]) {
        if (!code) continue;
        await leaveRoom(owner, code).catch(() => undefined);
    }
}
}

void main();
