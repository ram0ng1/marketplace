declare module 'qrcode' {
    export type QRCodeErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

    export interface QRCodeToDataURLOptions {
        version?: number;
        errorCorrectionLevel?: QRCodeErrorCorrectionLevel;
        type?: 'image/png' | 'image/jpeg' | 'image/webp';
        rendererOpts?: { quality?: number };
        margin?: number;
        scale?: number;
        width?: number;
        color?: { dark?: string; light?: string };
    }

    export interface QRCodeToStringOptions extends QRCodeToDataURLOptions {
        type?: 'utf8' | 'svg' | 'terminal';
    }

    export function toDataURL(text: string, opts?: QRCodeToDataURLOptions): Promise<string>;
    export function toDataURL(text: string, opts: QRCodeToDataURLOptions, cb: (err: Error | null, url: string) => void): void;
    export function toDataURL(text: string, cb: (err: Error | null, url: string) => void): void;

    export function toString(text: string, opts?: QRCodeToStringOptions): Promise<string>;
    export function toCanvas(canvas: HTMLCanvasElement, text: string, opts?: QRCodeToDataURLOptions): Promise<HTMLCanvasElement>;

    const QRCode: {
        toDataURL: typeof toDataURL;
        toString: typeof toString;
        toCanvas: typeof toCanvas;
    };

    export default QRCode;
}
