export declare const BRAND_BLUE = "#155dfc";
export declare const TAGLINE = "Votre toit, notre mission.";
export type Tone = 'blue' | 'green' | 'amber' | 'red' | 'gray';
export declare function esc(s: unknown): string;
export interface Frame {
    brandName: string;
    assetBase: string;
    preheader?: string;
    reason?: string;
    links: {
        label: string;
        href: string;
    }[];
    apps?: {
        ios?: string;
        android?: string;
        label?: string;
    };
    social?: {
        facebook?: string;
        tiktok?: string;
        linkedin?: string;
    };
}
export type Art = 'house' | 'lock' | 'shield' | 'mail' | 'clipboard' | 'trophy' | 'search' | 'bell' | 'calendar' | 'coins' | 'key' | 'gift' | 'chat' | 'suitcase' | 'clock' | 'idcard' | 'tag';
export interface Parts {
    art?: Art;
    badge?: {
        text: string;
        tone: Tone;
    };
    title: string;
    intro?: string;
    card?: {
        heading?: string;
        sub?: string;
        image?: string;
        rows: [string, string][];
    };
    quote?: {
        label: string;
        text: string;
    };
    money?: {
        rows: {
            label: string;
            value: string;
            strong?: boolean;
            tone?: Tone;
        }[];
    };
    callout?: {
        tone: Tone;
        text: string;
    };
    checklist?: {
        title: string;
        items: string[];
    };
    listings?: {
        href: string;
        title: string;
        sub?: string;
        price?: string;
        image?: string;
    }[];
    code?: {
        label: string;
        value: string;
    };
    rawLink?: {
        label: string;
        href: string;
    };
    cta?: {
        href: string;
        label: string;
        color?: string;
    };
    secondary?: {
        href: string;
        label: string;
    };
    outro?: string;
}
export declare function button(href: string, label: string, color?: string): string;
export declare function body(x: Parts): string;
export declare function frame(f: Frame, inner: string): string;
