export declare const PRIVATE_IMAGE: {
    type: "authenticated";
    resource_type: "image";
};
export declare function publicIdFromUrl(url: string): string | null;
export declare function viewLink(url?: string | null, publicId?: string | null): string | undefined;
export declare function signPrivateLinks<T>(value: T, keys: string[]): T;
