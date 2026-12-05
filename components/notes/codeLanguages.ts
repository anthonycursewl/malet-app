import i18n from '@/shared/i18n';

export type CodeLanguage = {
    /** Valor canónico que se escribe en el fence del Markdown. */
    value: string;
    /** Nombre legible que se muestra en la cabecera del bloque. */
    label: string;
    /** Extensión del archivo ficticio de la cabecera (`snippet.ts`). */
    extension: string;
    /** Aliases aceptados al leer el fence (`js`, `tsx`, `sh`…). */
    aliases: readonly string[];
    /** Identificador de la gramática de lowlight, si difiere del valor. */
    highlight?: string;
};

/**
 * Lenguajes habituales en las notas. El orden es el que se usa en cualquier
 * selector futuro, así que los más comunes van primero.
 */
export const CODE_LANGUAGES: readonly CodeLanguage[] = [
    { value: 'ts', label: 'TypeScript', extension: 'ts', aliases: ['typescript', 'mts', 'cts'], highlight: 'typescript' },
    { value: 'tsx', label: 'TSX', extension: 'tsx', aliases: [], highlight: 'typescript' },
    { value: 'js', label: 'JavaScript', extension: 'js', aliases: ['javascript', 'mjs', 'cjs', 'node'], highlight: 'javascript' },
    { value: 'jsx', label: 'JSX', extension: 'jsx', aliases: [], highlight: 'javascript' },
    { value: 'json', label: 'JSON', extension: 'json', aliases: ['jsonc'] },
    { value: 'html', label: 'HTML', extension: 'html', aliases: ['htm', 'xhtml'], highlight: 'xml' },
    { value: 'css', label: 'CSS', extension: 'css', aliases: [] },
    { value: 'scss', label: 'SCSS', extension: 'scss', aliases: ['sass'] },
    { value: 'bash', label: 'Bash', extension: 'sh', aliases: ['sh', 'shell', 'zsh', 'console', 'shellscript'], highlight: 'bash' },
    { value: 'python', label: 'Python', extension: 'py', aliases: ['py', 'python3'] },
    { value: 'java', label: 'Java', extension: 'java', aliases: [] },
    { value: 'kotlin', label: 'Kotlin', extension: 'kt', aliases: ['kt', 'kts'] },
    { value: 'swift', label: 'Swift', extension: 'swift', aliases: [] },
    { value: 'go', label: 'Go', extension: 'go', aliases: ['golang'] },
    { value: 'rust', label: 'Rust', extension: 'rs', aliases: ['rs'] },
    { value: 'c', label: 'C', extension: 'c', aliases: [] },
    { value: 'cpp', label: 'C++', extension: 'cpp', aliases: ['c++', 'cxx', 'cc', 'hpp', 'hxx'] },
    { value: 'csharp', label: 'C#', extension: 'cs', aliases: ['c#', 'cs', 'dotnet'] },
    { value: 'php', label: 'PHP', extension: 'php', aliases: [] },
    { value: 'ruby', label: 'Ruby', extension: 'rb', aliases: ['rb'] },
    { value: 'sql', label: 'SQL', extension: 'sql', aliases: [] },
    { value: 'yaml', label: 'YAML', extension: 'yml', aliases: ['yml'] },
    { value: 'toml', label: 'TOML', extension: 'toml', aliases: [] },
    { value: 'ini', label: 'INI', extension: 'ini', aliases: ['cfg', 'conf', 'properties'] },
    { value: 'markdown', label: 'Markdown', extension: 'md', aliases: ['md'] },
    { value: 'xml', label: 'XML', extension: 'xml', aliases: [] },
    { value: 'graphql', label: 'GraphQL', extension: 'graphql', aliases: ['gql'] },
    { value: 'diff', label: 'Diff', extension: 'diff', aliases: ['patch'] },
    { value: 'dockerfile', label: 'Dockerfile', extension: 'dockerfile', aliases: ['docker'] },
    { value: 'plaintext', label: 'Texto plano', extension: 'txt', aliases: ['text', 'txt', 'plain', 'none'], highlight: 'plaintext' },
];

const DEFAULT_EXTENSION = 'txt';

const plainLabel = (): string => i18n.t('notes:labels.plainText');

const LANGUAGES_BY_TOKEN = new Map<string, CodeLanguage>();

for (const language of CODE_LANGUAGES) {
    for (const token of [language.value, ...language.aliases]) {
        const key = token.toLowerCase();
        // El valor canónico y los primeros aliases ganan ante duplicados.
        if (!LANGUAGES_BY_TOKEN.has(key)) LANGUAGES_BY_TOKEN.set(key, language);
    }
}

/** Primer token del fence, sin espacios (`ts title=x` → `ts`). */
const firstToken = (value?: string | null): string =>
    (value ?? '').trim().split(/\s+/)[0] ?? '';

const findLanguage = (value?: string | null): CodeLanguage | undefined => {
    const token = firstToken(value);
    return token ? LANGUAGES_BY_TOKEN.get(token.toLowerCase()) : undefined;
};

/** Etiqueta legible para la cabecera del bloque de código. */
export function languageLabel(value?: string | null): string {
    const token = firstToken(value);
    if (!token) return plainLabel();
    const language = findLanguage(token);
    if (!language) return token;
    return language.value === 'plaintext' ? plainLabel() : language.label;
}

/** Nombre de archivo ficticio que acompaña al bloque, estilo documentación. */
export function languageFileName(value?: string | null): string {
    const extension = findLanguage(value)?.extension ?? DEFAULT_EXTENSION;
    return `snippet.${extension}`;
}

/**
 * Identificador que entiende lowlight. Los aliases (`js`, `tsx`, `html`…)
 * se resuelven a su gramática real y los desconocidos se dejan tal cual para
 * que lowlight decida si puede resaltarlos.
 */
export function languageHighlight(value?: string | null): string {
    const token = firstToken(value).toLowerCase();
    if (!token) return '';

    const language = findLanguage(token);
    return language?.highlight ?? language?.value ?? token;
}
