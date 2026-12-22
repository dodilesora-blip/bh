import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ModuleRef } from '@nestjs/core';
import { Model } from 'mongoose';
import { NotificationsService } from '../notifications/notifications.service';
import { UserDocument } from '../users/schemas/user.schema';
import { CreateOrderDto, DisputeDto, ItemsQueryDto, PutCartDto, RateDto } from './dto/essentials.dto';
import { CartLine, EssCartDocument, EssInterestDocument, EssItemOfferDocument, EssItemTypeDocument, EssKitOfferDocument, EssKitTemplateDocument, EssMarket, EssMarketDocument, EssOrderDocument, EssShopDocument, Lang2, OrderLine, OrderPart, PartStatus } from './schemas/essentials.schema';
export type Problem = 'gone' | 'stock' | 'no_delivery' | 'min_order';
export interface PricedLine extends CartLine {
    index: number;
    shopId?: string;
    ok: boolean;
    problem?: Problem;
    line?: OrderLine;
    stock?: number;
}
export declare class EssentialsService implements OnModuleInit {
    readonly markets: Model<EssMarketDocument>;
    readonly itemTypes: Model<EssItemTypeDocument>;
    readonly templates: Model<EssKitTemplateDocument>;
    readonly shops: Model<EssShopDocument>;
    readonly kitOffers: Model<EssKitOfferDocument>;
    readonly itemOffers: Model<EssItemOfferDocument>;
    readonly carts: Model<EssCartDocument>;
    readonly orders: Model<EssOrderDocument>;
    readonly interest: Model<EssInterestDocument>;
    readonly users: Model<UserDocument>;
    private readonly leases;
    private readonly properties;
    readonly notifications: NotificationsService;
    private readonly moduleRef;
    private readonly logger;
    private readonly codeSecret;
    constructor(markets: Model<EssMarketDocument>, itemTypes: Model<EssItemTypeDocument>, templates: Model<EssKitTemplateDocument>, shops: Model<EssShopDocument>, kitOffers: Model<EssKitOfferDocument>, itemOffers: Model<EssItemOfferDocument>, carts: Model<EssCartDocument>, orders: Model<EssOrderDocument>, interest: Model<EssInterestDocument>, users: Model<UserDocument>, leases: Model<any>, properties: Model<any>, notifications: NotificationsService, moduleRef: ModuleRef, config: ConfigService);
    onModuleInit(): Promise<void>;
    market(country?: string): Promise<EssMarket>;
    zoneFor(shop: any, city: string): any;
    shopCard(shop: any, city?: string): {
        _id: string;
        name: any;
        slug: any;
        logo: any;
        photo: any;
        city: any;
        rating: number;
        ratingCount: any;
        deliveredCount: any;
        verified: boolean;
        minOrder: any;
        delivery: {
            fee: any;
            minutes: any;
        } | null;
    };
    shopsIn(city: string): Promise<any[]>;
    defaultCity(userId: string): Promise<string>;
    private currentLease;
    deliveryDefaults(userId: string): Promise<{
        name: any;
        phone: any;
        address: string;
        district: string;
        city: any;
        date: string | undefined;
        leaseId: string | undefined;
    }>;
    home(userId: string, cityIn?: string): Promise<{
        city: string;
        currency: string;
        serviceFee: number;
        cities: {
            name: string;
            live: boolean;
        }[];
        shopCount: number;
        kits: {
            _id: string;
            key: any;
            name: any;
            description: any;
            icon: any;
            image: any;
            itemCount: any;
            fromPrice: number | null;
            shopCount: number;
            bestValue: boolean;
        }[];
        categories: {
            key: string;
            count: number;
        }[];
        popular: {
            key: any;
            name: any;
            icon: any;
        }[];
        popularItems: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
        activeOrder: {
            _id: string;
            number: any;
            status: any;
            shopName: any;
            iconKey: any;
            code: string | undefined;
        } | null;
        cartCount: number;
        wanted: boolean;
    }>;
    kitTemplateOffers(templateId: string, city: string): Promise<{
        template: {
            _id: string;
            key: any;
            name: any;
            description: any;
            icon: any;
            image: any;
            lines: any;
            options: any;
        };
        offers: {
            _id: string;
            price: number;
            photos: string[];
            prepHours: number;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
    }>;
    private templateView;
    kitOffer(id: string, city: string): Promise<{
        _id: string;
        price: any;
        photos: any;
        available: any;
        prepHours: any;
        template: {
            _id: string;
            key: any;
            name: any;
            description: any;
            icon: any;
            image: any;
            lines: any;
            options: any;
        };
        shop: {
            _id: string;
            name: any;
            slug: any;
            logo: any;
            photo: any;
            city: any;
            rating: number;
            ratingCount: any;
            deliveredCount: any;
            verified: boolean;
            minOrder: any;
            delivery: {
                fee: any;
                minutes: any;
            } | null;
        };
        otherShops: number;
        addOns: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
    }>;
    private typeMap;
    private itemCard;
    items(q: ItemsQueryDto): Promise<{
        city: string;
        items: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
    }>;
    itemOffer(id: string, city: string): Promise<{
        description: any;
        photos: any;
        options: any;
        warrantyDays: any;
        assembly: boolean;
        available: any;
        others: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
        lowest: boolean;
        together: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
        _id: string;
        itemTypeKey: any;
        typeName: any;
        icon: any;
        size: any;
        electrical: boolean;
        title: any;
        brand: any;
        price: any;
        photo: any;
        stock: any;
        isNew: boolean;
        colours: any;
        shop: {
            _id: string;
            name: any;
            slug: any;
            logo: any;
            photo: any;
            city: any;
            rating: number;
            ratingCount: any;
            deliveredCount: any;
            verified: boolean;
            minOrder: any;
            delivery: {
                fee: any;
                minutes: any;
            } | null;
        };
    }>;
    private boughtWith;
    itemTypeOffers(key: string, city: string): Promise<{
        type: {
            key: any;
            name: any;
            icon: any;
        };
        items: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
    }>;
    shopPage(slug: string, city: string): Promise<{
        shop: {
            about: any;
            photos: any;
            openingHours: any;
            address: any;
            zones: any;
            _id: string;
            name: any;
            slug: any;
            logo: any;
            photo: any;
            city: any;
            rating: number;
            ratingCount: any;
            deliveredCount: any;
            verified: boolean;
            minOrder: any;
            delivery: {
                fee: any;
                minutes: any;
            } | null;
        };
        kits: {
            _id: string;
            key: any;
            name: any;
            icon: any;
            price: number;
            photo: string;
        }[];
        items: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
        reviews: {
            rating: any;
            review: any;
            at: any;
            name: string;
        }[];
    }>;
    addInterest(userId: string, city: string): Promise<{
        ok: boolean;
    }>;
    getCart(userId: string): Promise<{
        city: string;
        currency: string;
        groups: {
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
            lines: {
                index: number;
                kind: "kit" | "item";
                offerId: string;
                qty: number;
                options: Record<string, string>;
                removed: string[];
                removedNames: Lang2[];
                ok: boolean;
                problem: Problem | undefined;
                stock: number | undefined;
                name?: Lang2 | undefined;
                icon?: string;
                iconKey?: string;
                photo?: string;
                unitPrice?: number | undefined;
                total?: number | undefined;
                choices?: Lang2[] | undefined;
                contents?: Lang2[];
                warrantyDays?: number;
            }[];
            subtotal: number;
            deliveryFee: any;
            belowMin: boolean;
        }[];
        orphans: {
            index: number;
            kind: "kit" | "item";
            offerId: string;
            qty: number;
            ok: boolean;
            problem: Problem;
        }[];
        count: number;
        subtotal: number;
        deliveryFees: any;
        serviceFee: number;
        total: any;
        canOrder: boolean;
    }>;
    putCart(userId: string, dto: PutCartDto): Promise<{
        city: string;
        currency: string;
        groups: {
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
            lines: {
                index: number;
                kind: "kit" | "item";
                offerId: string;
                qty: number;
                options: Record<string, string>;
                removed: string[];
                removedNames: Lang2[];
                ok: boolean;
                problem: Problem | undefined;
                stock: number | undefined;
                name?: Lang2 | undefined;
                icon?: string;
                iconKey?: string;
                photo?: string;
                unitPrice?: number | undefined;
                total?: number | undefined;
                choices?: Lang2[] | undefined;
                contents?: Lang2[];
                warrantyDays?: number;
            }[];
            subtotal: number;
            deliveryFee: any;
            belowMin: boolean;
        }[];
        orphans: {
            index: number;
            kind: "kit" | "item";
            offerId: string;
            qty: number;
            ok: boolean;
            problem: Problem;
        }[];
        count: number;
        subtotal: number;
        deliveryFees: any;
        serviceFee: number;
        total: any;
        canOrder: boolean;
    }>;
    priceLines(city: string, lines: CartLine[]): Promise<PricedLine[]>;
    cartView(city: string, lines: CartLine[]): Promise<{
        city: string;
        currency: string;
        groups: {
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
            lines: {
                index: number;
                kind: "kit" | "item";
                offerId: string;
                qty: number;
                options: Record<string, string>;
                removed: string[];
                removedNames: Lang2[];
                ok: boolean;
                problem: Problem | undefined;
                stock: number | undefined;
                name?: Lang2 | undefined;
                icon?: string;
                iconKey?: string;
                photo?: string;
                unitPrice?: number | undefined;
                total?: number | undefined;
                choices?: Lang2[] | undefined;
                contents?: Lang2[];
                warrantyDays?: number;
            }[];
            subtotal: number;
            deliveryFee: any;
            belowMin: boolean;
        }[];
        orphans: {
            index: number;
            kind: "kit" | "item";
            offerId: string;
            qty: number;
            ok: boolean;
            problem: Problem;
        }[];
        count: number;
        subtotal: number;
        deliveryFees: any;
        serviceFee: number;
        total: any;
        canOrder: boolean;
    }>;
    createOrder(userId: string, dto: CreateOrderDto): Promise<{
        _id: string;
        number: string;
        total: number;
        currency: string;
        expiresAt: Date;
    }>;
    payable(userId: string, orderId: string): Promise<{
        amount: number;
        label: string;
        number: string;
    }>;
    markPaid(orderId: string, info: {
        checkoutPaymentId: string;
        providerReference?: string;
        method?: string;
        paidAt?: Date;
    }): Promise<'activated' | 'already_done' | 'not_possible'>;
    private money;
    myOrders(userId: string): Promise<{
        _id: string;
        number: any;
        status: any;
        total: any;
        currency: any;
        createdAt: any;
        date: any;
        icons: any;
        itemCount: any;
        parts: any;
    }[]>;
    myOrder(userId: string, id: string): Promise<{
        _id: string;
        number: any;
        status: any;
        currency: any;
        recipient: any;
        delivery: any;
        subtotal: any;
        deliveryFees: any;
        serviceFee: any;
        total: any;
        createdAt: any;
        paidAt: any;
        expiresAt: any;
        parts: any;
    }>;
    private ownedOrder;
    private partOf;
    studentReceived(userId: string, orderId: string, partId: string): Promise<{
        _id: string;
        number: any;
        status: any;
        currency: any;
        recipient: any;
        delivery: any;
        subtotal: any;
        deliveryFees: any;
        serviceFee: any;
        total: any;
        createdAt: any;
        paidAt: any;
        expiresAt: any;
        parts: any;
    }>;
    studentCancel(userId: string, orderId: string, partId: string): Promise<{
        _id: string;
        number: any;
        status: any;
        currency: any;
        recipient: any;
        delivery: any;
        subtotal: any;
        deliveryFees: any;
        serviceFee: any;
        total: any;
        createdAt: any;
        paidAt: any;
        expiresAt: any;
        parts: any;
    }>;
    studentDispute(userId: string, orderId: string, partId: string, dto: DisputeDto): Promise<{
        _id: string;
        number: any;
        status: any;
        currency: any;
        recipient: any;
        delivery: any;
        subtotal: any;
        deliveryFees: any;
        serviceFee: any;
        total: any;
        createdAt: any;
        paidAt: any;
        expiresAt: any;
        parts: any;
    }>;
    studentRate(userId: string, orderId: string, partId: string, dto: RateDto): Promise<{
        _id: string;
        number: any;
        status: any;
        currency: any;
        recipient: any;
        delivery: any;
        subtotal: any;
        deliveryFees: any;
        serviceFee: any;
        total: any;
        createdAt: any;
        paidAt: any;
        expiresAt: any;
        parts: any;
    }>;
    checkCode(partId: string, code: string): boolean;
    markDelivered(o: EssOrderDocument, p: OrderPart, by: 'shop' | 'student' | 'admin'): Promise<void>;
    step(o: EssOrderDocument, p: OrderPart, from: PartStatus[], to: PartStatus): Promise<void>;
    cancelPart(o: EssOrderDocument, p: OrderPart, by: 'student' | 'shop' | 'system' | 'admin', reason: string, from: PartStatus[]): Promise<void>;
    refund(orderId: string, partId: string, amount: number, reason: string): Promise<boolean>;
    closeIfDone(orderId: string): Promise<void>;
    notify(userId: string, link: string, en: {
        title: string;
        message: string;
    }, fr: {
        title: string;
        message: string;
    }, metadata?: Record<string, any>): Promise<void>;
    expireUnpaid(): Promise<number>;
    chaseShops(): Promise<void>;
    releaseHeld(): Promise<number>;
    orderWithPart(partId: string): Promise<{
        o: EssOrderDocument;
        p: OrderPart;
    }>;
    assertOwner(shop: any, userId: string): void;
}
