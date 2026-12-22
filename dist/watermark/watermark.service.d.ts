export declare class WatermarkService {
    private readonly logger;
    private pattern;
    applyWatermark(imageBuffer: Buffer): Promise<Buffer>;
}
