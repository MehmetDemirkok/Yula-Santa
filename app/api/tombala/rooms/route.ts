import { NextResponse } from "next/server";
import { authorizeTombalaMember, parseSmallJson, roomJson, tombalaRoomErrorResponse } from "@/lib/tombala/api";
import { createRoom } from "@/lib/tombala/store";

/** Creates a team room for signed-in members and returns its state. */
export async function POST(request: Request) {
    const authResult = await authorizeTombalaMember(request, "tombala-room-create");
    if (!authResult.ok) return authResult.response;

    const body = await parseSmallJson(request, 2048);
    if (!body.ok) return NextResponse.json({ error: "invalid" }, { status: 400 });

    try {
        const room = await createRoom(authResult.member.owner, authResult.member.name, body.value.teamName);
        return roomJson(room, 201);
    } catch (error) {
        return tombalaRoomErrorResponse(error);
    }
}
