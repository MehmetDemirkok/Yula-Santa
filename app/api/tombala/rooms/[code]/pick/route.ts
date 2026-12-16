import { NextResponse } from "next/server";
import { authorizeTombalaMember, parseSmallJson, roomJson, tombalaRoomErrorResponse } from "@/lib/tombala/api";
import { pickRoomCard } from "@/lib/tombala/store";

type Context = { params: Promise<{ code: string }> };

/** A lobby member picks (or changes) their colorful card from the room's pool. */
export async function POST(request: Request, { params }: Context) {
    const authResult = await authorizeTombalaMember(request, "tombala-room-pick");
    if (!authResult.ok) return authResult.response;

    const body = await parseSmallJson(request, 512);
    if (!body.ok) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const pick = body.value.pick;
    if (typeof pick !== "number" || !Number.isInteger(pick)) {
        return NextResponse.json({ error: "invalid" }, { status: 400 });
    }

    const { code } = await params;
    try {
        return roomJson(await pickRoomCard(authResult.member.owner, code, pick));
    } catch (error) {
        return tombalaRoomErrorResponse(error);
    }
}
