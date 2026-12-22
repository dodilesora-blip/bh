export declare class CreateReportDto {
    reason: string;
    details?: string;
}
export declare class CreateUserReportDto extends CreateReportDto {
    conversationId?: string;
    messageId?: string;
}
