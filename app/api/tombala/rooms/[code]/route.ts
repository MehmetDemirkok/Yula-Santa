import { NextResponse } from "next/server";
import { authorizeTombalaMember, roomJson, tombalaRoomErrorResponse } from "@/lib/tombala/api";
import { getRoomView, leaveRoom } from "@/lib/tombala/store";

type Context = { params: Promise<{ code: string }> };

/** Current room state (called numbers, member statuses, the caller's own card). */
export async function GET(request: Request, { params }: Context) {
    const authResult = await authorizeTombalaMember(request, "tombala-room-state");
    if (!authResult.ok) return authResult.response;
    const { code } = await params;
    try {
        return roomJson(await getRoomView(authResult.member.owner, code));
    } catch (error) {
        return tombalaRoomErrorResponse(error);
    }
}

/** Leaves the team room. Host role passes to the next member; an empty room is deleted. */
export async function DELETE(request: Request, { params }: Context) {
    const authResult = await authorizeTombalaMember(request, "tombala-room-leave");
    if (!authResult.ok) return authResult.response;
    const { code } = await params;
    try {
        await leaveRoom(authResult.member.owner, code);
        return NextResponse.json({ ok: true });
    } catch (error) {
        return tombalaRoomErrorResponse(error);
    }
}
