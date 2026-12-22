export declare function readUploads(req: any, opts: {
    kind: 'image' | 'video';
    maxFiles: number;
    maxFileMb: number;
}): Promise<{
    buffer: Buffer;
    mimetype: string;
}[]>;
