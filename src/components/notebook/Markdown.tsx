'use client';

import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';

const CITATION = '#citation-';

/** « [2] » ou « [1, 3] » devient un lien par extrait cité. Le code est laissé tel quel : tab[2] n'est pas une citation. */
function avecLiens(texte: string, numeros: number[]) {
    return texte.replace(/(```[\s\S]*?```|`[^`\n]*`)|\[(\d+(?:\s*,\s*\d+)*)\](?!\()/g, (tout, code, groupe) => {
        if (code) return code;
        const cites = groupe.split(',').map(Number);
        return cites.every((n: number) => numeros.includes(n))
            ? cites.map((n: number) => `[${n}](${CITATION}${n})`).join('') : tout;
    });
}

/** Le modèle écrit parfois ses formules \( ... \) et \[ ... \], que remark-math ne connaît pas. */
function avecDollars(texte: string) {
    return texte.replace(/(```[\s\S]*?```|`[^`\n]*`)|\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/g,
        (_, code, ligne, bloc) => code ?? (ligne ? `$${ligne.trim()}$` : `\n$$\n${bloc.trim()}\n$$\n`));
}

type Noeud = { type: string; value?: string; children?: Noeud[] };

/** Le modèle va à la ligne avec <br> dans les tableaux. Toute autre balise HTML reste du texte. */
function remarkBr() {
    const parcourir = (noeud: Noeud) => noeud.children?.forEach(enfant => {
        if (enfant.type === 'html' && /^<br\s*\/?>$/i.test(enfant.value ?? '')) {
            enfant.type = 'break';
            delete enfant.value;
        }
        parcourir(enfant);
    });
    return parcourir;
}

interface Props {
    children: string;
    citations?: number[];
    onCitation?: (numero: number) => void;
}

/** Texte écrit par l'assistant : tableaux, formules et extraits cités. */
export default function Markdown({ children, citations = [], onCitation }: Props) {
    return (
        <div className="text-sm leading-relaxed break-words space-y-3 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_h3]:font-bold [&_h4]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_pre]:bg-gray-900 [&_pre]:text-gray-100 [&_pre]:p-3 [&_pre]:rounded-lg [&_pre]:overflow-x-auto [&_:not(pre)>code]:bg-purple-50 dark:[&_:not(pre)>code]:bg-gray-700 [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:rounded [&_table]:block [&_table]:overflow-x-auto [&_th]:border [&_td]:border [&_th]:border-purple-200 [&_td]:border-purple-200 dark:[&_th]:border-gray-600 dark:[&_td]:border-gray-600 [&_th]:px-3 [&_td]:px-3 [&_th]:py-1.5 [&_td]:py-1.5 [&_th]:text-left [&_blockquote]:border-l-4 [&_blockquote]:border-purple-300 [&_blockquote]:pl-3 [&_hr]:border-purple-100 dark:[&_hr]:border-gray-700">
            <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath, remarkBr]}
                rehypePlugins={[rehypeKatex]}
                urlTransform={defaultUrlTransform}
                components={{
                    a: ({ href, children: texte }) => href?.startsWith(CITATION) ? (
                        <button
                            type="button"
                            onClick={() => onCitation?.(Number(href.slice(CITATION.length)))}
                            className="mx-0.5 px-1.5 rounded-full bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 text-xs font-bold align-baseline hover:bg-purple-600 hover:text-white transition-colors"
                        >
                            {texte}
                        </button>
                    ) : <a href={href} target="_blank" rel="noopener noreferrer" className="text-purple-600 dark:text-purple-400 underline">{texte}</a>,
                    // Une image écrite par le modèle enverrait une requête à un site choisi par un document
                    img: () => null,
                }}
            >
                {avecLiens(avecDollars(children), citations)}
            </ReactMarkdown>
        </div>
    );
}
