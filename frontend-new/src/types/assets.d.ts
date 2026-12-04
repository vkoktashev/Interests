declare module '*.svg' {
    const source: string;
    export default source;
}

declare module '*.png' {
    const source: string;
    export default source;
}

declare function __(message: string): string;
