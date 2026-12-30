import CodeBlock from '@tiptap/extension-code-block';
import { LANGAGE_TABLEAU, lireTableau, nombreDeColonnes } from '@/utils/export/tableau';

/**
 * Le bloc de code des pages de lecture. Un bloc de langage « tableau » (l'éditeur n'a pas de tableau, voir
 * utils/export/tableau.ts) s'y montre comme un vrai tableau ; les autres restent du code.
 */
const CodeBlockLecture = CodeBlock.extend({
    addNodeView() {
        return ({ node }) => {
            const tableau = node.attrs.language === LANGAGE_TABLEAU ? lireTableau(node.textContent) : null;
            if (!tableau) {
                const pre = document.createElement('pre');
                const code = document.createElement('code');
                if (node.attrs.language) {
                    pre.dataset.language = node.attrs.language;
                    code.className = `language-${node.attrs.language}`;
                }
                pre.append(code);
                return { dom: pre, contentDOM: code };
            }

            const colonnes = nombreDeColonnes(tableau);
            const rangee = (cellules: string[], balise: 'th' | 'td') => {
                const tr = document.createElement('tr');
                for (let i = 0; i < colonnes; i++) {
                    const cellule = document.createElement(balise);
                    cellule.textContent = cellules[i] ?? '';
                    tr.append(cellule);
                }
                return tr;
            };
            const dom = document.createElement('div');
            dom.className = 'tableau-cours';
            dom.contentEditable = 'false';
            const table = document.createElement('table');
            if (tableau.entetes) {
                const thead = document.createElement('thead');
                thead.append(rangee(tableau.entetes, 'th'));
                table.append(thead);
            }
            const tbody = document.createElement('tbody');
            tableau.lignes.forEach(l => tbody.append(rangee(l, 'td')));
            table.append(tbody);
            dom.append(table);
            return { dom };
        };
    },
});

export default CodeBlockLecture;
