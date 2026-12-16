import { authorizeTombalaMember, roomJson, tombalaRoomErrorResponse } from "@/lib/tombala/api";
import { startRoom } from "@/lib/tombala/store";

type Context = { params: Promise<{ code: string }> };

/** Host starts a round (from the lobby) or deals a new round after a finished game. */
export async function POST(request: Request, { params }: Context) {
    const authResult = await authorizeTombalaMember(request, "tombala-room-start");
    if (!authResult.ok) return authResult.response;
    const { code } = await params;
    try {
        return roomJson(await startRoom(authResult.member.owner, code));
    } catch (error) {
        return tombalaRoomErrorResponse(error);
    }
}
