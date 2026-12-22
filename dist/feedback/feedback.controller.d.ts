import { FeedbackService } from './feedback.service';
declare class CreateFeedbackDto {
    rating?: number;
    category?: string;
    message: string;
    device?: string;
}
export declare class FeedbackController {
    private readonly feedback;
    constructor(feedback: FeedbackService);
    create(dto: CreateFeedbackDto, req: any): Promise<{
        received: true;
    }>;
}
export {};
