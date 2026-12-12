// The reasons a ticket is most often turned down, one tap each. Anything else
// can be typed. A reason is always optional.
export const REJECT_PRESETS = ["duplicate", "not needed", "needs more detail"];

// The backend's limit on a reason
export const MAX_REJECT_REASON_LENGTH = 1000;

// What is sent as `reason`: trimmed, capped, or nothing at all
export const cleanReason = (raw: string): string | undefined => {
    const reason = raw.trim().slice(0, MAX_REJECT_REASON_LENGTH);
    return reason || undefined;
};

// The newest reason recorded against a ticket, from its audit trail
export const latestRejection = <
    E extends {
        kind: string;
        actor_id: string | null;
        payload: Record<string, unknown>;
        created_at: string;
    },
>(
    events: E[]
): { reason: string; actorId: string | null; at: string } | null => {
    const rejections = events
        .filter((event) => event.kind === "rejected")
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
    const last = rejections.at(-1);
    if (!last) return null;
    const reason = last.payload?.reason;
    return {
        reason: typeof reason === "string" ? reason.trim() : "",
        actorId: last.actor_id,
        at: last.created_at,
    };
};
