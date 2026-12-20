/**
 * Comparaison mot à mot de deux textes, pour montrer ce qu'une branche change : mots gardés, retirés, ajoutés.
 */

export interface Morceau {
    type: 'meme' | 'retire' | 'ajoute';
    texte: string;
}

type Bloc = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Bloc[] };

/** Nœuds de l'éditeur qui finissent une ligne. */
const LIGNES = new Set(['paragraph', 'heading', 'listItem', 'taskItem', 'codeBlock', 'tableRow', 'blockquote']);

/** Texte lisible des blocs de l'éditeur : une ligne par paragraphe, titre ou élément de liste. */
export function texteDesBlocs(blocs: unknown): string {
    if (!Array.isArray(blocs)) return '';
    const lignes: string[] = [];
    let courante = '';
    const finir = () => {
        if (courante.trim()) lignes.push(courante.trim());
        courante = '';
    };
    const parcourir = (b: Bloc) => {
        if (!b || typeof b !== 'object') return;
        if (b.type === 'text') {
            courante += b.text ?? '';
            return;
        }
        if (b.type === 'hardBreak') {
            finir();
            return;
        }
        if (b.type === 'image') {
            courante += ` [image${b.attrs?.alt ? ` : ${String(b.attrs.alt)}` : ''}] `;
            return;
        }
        const latex = b.attrs?.latex;
        if (typeof latex === 'string') courante += ` $${latex}$ `;
        if (b.type === 'tableCell' || b.type === 'tableHeader') {
            (b.content ?? []).forEach(parcourir);
            courante += ' | ';
            return;
        }
        (b.content ?? []).forEach(parcourir);
        if (b.type && LIGNES.has(b.type)) finir();
    };
    (blocs as Bloc[]).forEach(parcourir);
    finir();
    return lignes.join('\n');
}

/** Au-delà, la comparaison serait trop longue : le texte est montré retiré puis ajouté en entier. */
const LIMITE = 4_000_000;

/** Ce qui change d'un texte à l'autre, mot par mot (les espaces et retours à la ligne comptent comme des mots). */
export function diffMots(avant: string, apres: string): Morceau[] {
    const a = avant.match(/\s+|[^\s]+/g) ?? [];
    const b = apres.match(/\s+|[^\s]+/g) ?? [];
    // Début et fin communs : la table ne porte que sur le milieu
    let debut = 0;
    while (debut < a.length && debut < b.length && a[debut] === b[debut]) debut++;
    let fin = 0;
    while (fin < a.length - debut && fin < b.length - debut && a[a.length - 1 - fin] === b[b.length - 1 - fin]) fin++;
    const ma = a.slice(debut, a.length - fin);
    const mb = b.slice(debut, b.length - fin);

    const morceaux: Morceau[] = [];
    const ajouter = (type: Morceau['type'], texte: string) => {
        if (!texte) return;
        const dernier = morceaux[morceaux.length - 1];
        if (dernier?.type === type) dernier.texte += texte;
        else morceaux.push({ type, texte });
    };

    ajouter('meme', a.slice(0, debut).join(''));
    if (ma.length * mb.length > LIMITE) {
        ajouter('retire', ma.join(''));
        ajouter('ajoute', mb.join(''));
    } else {
        // Plus longue sous-suite commune, par programmation dynamique depuis la fin
        const n = ma.length, m = mb.length;
        const t: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
        for (let i = n - 1; i >= 0; i--) {
            for (let j = m - 1; j >= 0; j--) {
                t[i][j] = ma[i] === mb[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
            }
        }
        let i = 0, j = 0;
        while (i < n && j < m) {
            if (ma[i] === mb[j]) { ajouter('meme', ma[i]); i++; j++; }
            else if (t[i + 1][j] >= t[i][j + 1]) { ajouter('retire', ma[i]); i++; }
            else { ajouter('ajoute', mb[j]); j++; }
        }
        while (i < n) ajouter('retire', ma[i++]);
        while (j < m) ajouter('ajoute', mb[j++]);
    }
    ajouter('meme', a.slice(a.length - fin).join(''));
    return morceaux;
}
