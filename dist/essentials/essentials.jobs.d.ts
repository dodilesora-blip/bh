import { EssentialsService } from './essentials.service';
export declare class EssentialsJobs {
    private readonly ess;
    private readonly logger;
    private running;
    constructor(ess: EssentialsService);
    run(): Promise<void>;
}
