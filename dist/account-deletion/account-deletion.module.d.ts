import { AccountDeletionService } from './account-deletion.service';
declare class DeleteAccountDto {
    password?: string;
    confirm?: boolean;
}
export declare class AccountDeletionController {
    private readonly service;
    constructor(service: AccountDeletionService);
    check(req: any): Promise<import("./account-deletion.service").DeletionCheck>;
    remove(dto: DeleteAccountDto, req: any): Promise<{
        message: string;
    }>;
}
export declare class AccountDeletionModule {
}
export {};
