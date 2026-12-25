import { WishlistsService } from './wishlists.service';
declare class CreateWishlistDto {
    name: string;
    propertyId?: string;
}
declare class RenameWishlistDto {
    name: string;
}
export declare class WishlistsController {
    private readonly service;
    constructor(service: WishlistsService);
    mine(req: any): Promise<any>;
    create(req: any, dto: CreateWishlistDto): Promise<{
        id: string;
        name: any;
        count: number;
    }>;
    shared(token: string): Promise<{
        name: any;
        ownerFirstName: string | null;
        ownerPicture: any;
        properties: unknown[];
    }>;
    containing(req: any, propertyId: string): Promise<any>;
    detail(req: any, id: string): Promise<{
        id: string;
        name: any;
        shareLink: string | null;
        properties: unknown[];
    }>;
    rename(req: any, id: string, dto: RenameWishlistDto): Promise<{
        id: string;
        name: string;
    }>;
    remove(req: any, id: string): Promise<{
        deleted: boolean;
    }>;
    add(req: any, id: string, propertyId: string): Promise<{
        added: boolean;
    }>;
    removeProperty(req: any, id: string, propertyId: string): Promise<{
        removed: boolean;
    }>;
    share(req: any, id: string): Promise<{
        shareLink: string | null;
        token: any;
    }>;
    stopSharing(req: any, id: string): Promise<{
        shareLink: null;
    }>;
}
export {};
