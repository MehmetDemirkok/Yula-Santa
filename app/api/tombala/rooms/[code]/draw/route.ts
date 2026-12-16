import { authorizeTombalaMember, roomJson, tombalaRoomErrorResponse } from "@/lib/tombala/api";
import { drawRoomNumber } from "@/lib/tombala/store";

type Context = { params: Promise<{ code: string }> };

/** Any member of the room draws the next number from the shared 1–90 deck. */
export async function POST(request: Request, { params }: Context) {
    const authResult = await authorizeTombalaMember(request, "tombala-room-draw");
    if (!authResult.ok) return authResult.response;
    const { code } = await params;
    try {
        return roomJson(await drawRoomNumber(authResult.member.owner, code));
    } catch (error) {
        return tombalaRoomErrorResponse(error);
    }
}
