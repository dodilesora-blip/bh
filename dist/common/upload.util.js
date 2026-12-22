"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readUploads = readUploads;
const common_1 = require("@nestjs/common");
async function readUploads(req, opts) {
    const files = [];
    const type = opts.kind === 'image' ? /^image\// : /^video\//;
    try {
        for await (const part of req.parts({ limits: { files: opts.maxFiles, fileSize: opts.maxFileMb * 1024 * 1024 } })) {
            if (part.type !== 'file')
                continue;
            const mimetype = String(part.mimetype || '').toLowerCase();
            if (!type.test(mimetype)) {
                part.file.resume();
                throw new common_1.BadRequestException(opts.kind === 'image' ? 'Only photos can be uploaded here' : 'Only videos can be uploaded here');
            }
            const chunks = [];
            for await (const chunk of part.file)
                chunks.push(Buffer.from(chunk));
            files.push({ buffer: Buffer.concat(chunks), mimetype });
        }
    }
    catch (err) {
        if (err instanceof common_1.BadRequestException)
            throw err;
        const code = String(err?.code ?? '');
        if (code === 'FST_REQ_FILE_TOO_LARGE')
            throw new common_1.PayloadTooLargeException(`Each file can be up to ${opts.maxFileMb} MB`);
        if (code === 'FST_FILES_LIMIT')
            throw new common_1.PayloadTooLargeException(`Up to ${opts.maxFiles} files at a time`);
        throw err;
    }
    if (!files.length)
        throw new common_1.BadRequestException('No file uploaded');
    return files;
}
//# sourceMappingURL=upload.util.js.map