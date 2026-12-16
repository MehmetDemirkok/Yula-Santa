import { NextResponse } from "next/server";
import { authorizeTombalaMember, parseSmallJson, roomJson, tombalaRoomErrorResponse } from "@/lib/tombala/api";
import { joinRoom } from "@/lib/tombala/store";

/** Joins a team room by its 6-character invite code (signed-in members only). */
export async function POST(request: Request) {
    const authResult = await authorizeTombalaMember(request, "tombala-room-join");
    if (!authResult.ok) return authResult.response;

    const body = await parseSmallJson(request, 2048);
    if (!body.ok) return NextResponse.json({ error: "invalid" }, { status: 400 });

    try {
        const room = await joinRoom(authResult.member.owner, authResult.member.name, body.value.code);
        return roomJson(room);
    } catch (error) {
        return tombalaRoomErrorResponse(error);
    }
}
