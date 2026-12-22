"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SESSION_FIELDS = void 0;
exports.hasLiveSession = hasLiveSession;
exports.sessionIsLive = sessionIsLive;
exports.startSessionSweep = startSessionSweep;
const mongoose_1 = require("mongoose");
exports.SESSION_FIELDS = 'isActive sessions.id sessions.isActive sessions.expiresAt';
function hasLiveSession(user, sessionId) {
    if (!user || user.isActive === false || !sessionId)
        return false;
    const now = Date.now();
    return (user.sessions ?? []).some((s) => s?.id === sessionId && s.isActive && (!s.expiresAt || new Date(s.expiresAt).getTime() > now));
}
async function sessionIsLive(userModel, userId, sessionId) {
    if (!userId || !mongoose_1.Types.ObjectId.isValid(userId))
        return false;
    const user = await userModel.findById(userId).select(exports.SESSION_FIELDS).lean();
    return hasLiveSession(user, sessionId);
}
function startSessionSweep(opts) {
    const timer = setInterval(async () => {
        try {
            const server = opts.getServer();
            if (!server?.fetchSockets)
                return;
            const sockets = await server.fetchSockets();
            if (!sockets.length)
                return;
            const ids = [...new Set(sockets.map((s) => opts.sessionOf(s).userId).filter((id) => !!id && mongoose_1.Types.ObjectId.isValid(id)))];
            const users = await opts.userModel.find({ _id: { $in: ids } }).select(exports.SESSION_FIELDS).lean();
            const byId = new Map(users.map((u) => [String(u._id), u]));
            let cut = 0;
            for (const s of sockets) {
                const { userId, sessionId } = opts.sessionOf(s);
                if (!hasLiveSession(userId ? byId.get(userId) : null, sessionId)) {
                    s.emit?.('session:ended', { reason: 'signed_out' });
                    s.disconnect(true);
                    cut++;
                }
            }
            if (cut)
                opts.logger.log(`Disconnected ${cut} socket(s) whose session ended`);
        }
        catch (err) {
            opts.logger.warn(`Session sweep failed: ${err?.message}`);
        }
    }, opts.everyMs ?? 60_000);
    timer.unref?.();
    return timer;
}
//# sourceMappingURL=socket-sessions.util.js.map