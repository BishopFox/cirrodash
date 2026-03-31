declare module 'prismjs' {
    interface Prism {
        highlight(text: string, grammar: any, language: string): string;
        languages: {
            [key: string]: any;
            cypher?: any;
            sql?: any;
        };
    }

    const prism: Prism;
    export = prism;
}

declare module 'prismjs/themes/prism.css';
declare module 'prismjs/components/prism-cypher';