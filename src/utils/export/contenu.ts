/**
 * Outils communs au lecteur, au PDF et au Word pour le contenu de l'éditeur (TipTap).
 */
import type { JSONContent } from '@tiptap/core';

const normaliser = (t: string) => t.toLowerCase().replace(/\s+/g, ' ').replace(/[\s:.]+$/, '').trim();

const texteDe = (node: JSONContent | undefined): string =>
    node?.type === 'text' ? node.text ?? '' : (node?.content ?? []).map(texteDe).join('');

/**
 * Le contenu sans son premier titre s'il répète le titre de l'élément. Le générateur commençait chaque notion par
 * son titre : il s'affichait deux fois, une fois comme titre de la notion, une fois dans son texte.
 */
export const sansTitreRepete = <T,>(content: T, titre?: string): T => {
    if (!titre || !Array.isArray(content) || content.length < 2) return content;
    const premier = content[0];
    if (premier?.type === 'heading' && normaliser(texteDe(premier)) === normaliser(titre)) {
        return content.slice(1) as T;
    }
    return content;
};

// ---------- formules ----------

/** Un morceau de formule : du texte, en indice ou en exposant. */
export interface MorceauFormule {
    t: string;
    pos?: 'sub' | 'sup';
}

const SYMBOLES: Record<string, string> = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ',
    vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ',
    sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ',
    Psi: 'Ψ', Omega: 'Ω',
    pm: '±', mp: '∓', times: '×', cdot: '·', div: '÷', ast: '∗', star: '⋆', circ: '∘', bullet: '•',
    leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', equiv: '≡', sim: '∼', simeq: '≃',
    propto: '∝', ll: '≪', gg: '≫', infty: '∞', partial: '∂', nabla: '∇', degree: '°',
    to: '→', rightarrow: '→', leftarrow: '←', gets: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐',
    Leftrightarrow: '⇔', implies: '⇒', iff: '⇔', mapsto: '↦', uparrow: '↑', downarrow: '↓',
    in: '∈', notin: '∉', ni: '∋', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇', cup: '∪', cap: '∩',
    emptyset: '∅', varnothing: '∅', forall: '∀', exists: '∃', neg: '¬', lnot: '¬', land: '∧', wedge: '∧',
    lor: '∨', vee: '∨', oplus: '⊕', otimes: '⊗', perp: '⊥', parallel: '∥', angle: '∠',
    sum: '∑', prod: '∏', int: '∫', iint: '∬', oint: '∮', ldots: '…', dots: '…', cdots: '⋯', vdots: '⋮',
    langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', vert: '|', mid: '|',
    hbar: 'ħ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ', aleph: 'ℵ', prime: '′',
};
const FONCTIONS = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh',
    'tanh', 'log', 'ln', 'lg', 'exp', 'lim', 'limsup', 'liminf', 'max', 'min', 'sup', 'inf', 'det', 'dim', 'ker',
    'gcd', 'deg', 'arg', 'mod', 'bmod', 'Pr']);
const TEXTE = new Set(['text', 'textrm', 'textbf', 'textit', 'texttt', 'mathrm', 'mathbf', 'mathit', 'mathsf',
    'mathtt', 'mathcal', 'mathscr', 'operatorname', 'boldsymbol', 'bm', 'overline', 'underline', 'bar', 'vec', 'hat',
    'tilde', 'dot', 'ddot', 'widehat', 'widetilde', 'overrightarrow', 'mbox', 'displaystyle']);
const ESPACES = new Set([',', ';', ':', '!', ' ', 'quad', 'qquad', 'enspace', 'thinspace', '\\']);
const DOUBLES: Record<string, string> = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', P: 'ℙ' };
const EXPOSANTS: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶',
    '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ' };
const INDICES: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆',
    '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎' };

/** Un indice ou un exposant en caractères Unicode, s'ils existent tous ; sinon null. */
export const enCaracteresUnicode = (m: MorceauFormule): string | null => {
    if (!m.pos) return m.t;
    const table = m.pos === 'sup' ? EXPOSANTS : INDICES;
    const chars = [...m.t];
    return chars.every(c => table[c]) ? chars.map(c => table[c]).join('') : null;
};

/** Des morceaux en texte d'une ligne : indices et exposants en caractères Unicode quand ils existent. */
const aplatir = (morceaux: MorceauFormule[]): string => morceaux.map(m => {
    const unicode = enCaracteresUnicode(m);
    if (unicode !== null) return unicode;
    const signe = m.pos === 'sup' ? '^' : '_';
    return [...m.t].length === 1 ? signe + m.t : `${signe}(${m.t})`;
}).join('');

/** Une formule LaTeX en texte lisible, avec ses indices et exposants. */
export const texEnMorceaux = (tex: string): MorceauFormule[] => {
    const s = tex ?? '';
    let i = 0;
    const morceaux: MorceauFormule[] = [];
    const ajouter = (t: string, pos?: 'sub' | 'sup') => {
        if (!t) return;
        const dernier = morceaux[morceaux.length - 1];
        if (dernier && dernier.pos === pos) dernier.t += t;
        else morceaux.push(pos ? { t, pos } : { t });
    };
    const lireNom = (): string => {
        const debut = i;
        while (i < s.length && /[a-zA-Z]/.test(s[i])) i++;
        if (i === debut && i < s.length) i++; // \, \{ \% …
        return s.slice(debut, i);
    };
    // Lit un argument (groupe {…} ou un seul signe) et le rend en texte simple
    const lireArgument = (pos?: 'sub' | 'sup'): string => {
        while (s[i] === ' ') i++;
        // Lu à part : ajouter() collerait l'argument au morceau d'avant
        const sauvegarde = morceaux.splice(0, morceaux.length);
        if (s[i] === '{') {
            i++;
            lireJusqua('}', pos);
            i++;
        } else if (s[i] === '\\') {
            i++;
            commande(lireNom(), pos);
        } else if (i < s.length) {
            ajouter(s[i++], pos);
        }
        const lu = aplatir(morceaux.splice(0, morceaux.length));
        morceaux.push(...sauvegarde);
        return lu;
    };
    const commande = (nom: string, pos?: 'sub' | 'sup') => {
        if (ESPACES.has(nom)) return ajouter(' ', pos);
        if ('{}%_$&#'.includes(nom) && nom.length === 1) return ajouter(nom, pos);
        if (SYMBOLES[nom]) return ajouter(SYMBOLES[nom], pos);
        if (FONCTIONS.has(nom)) return ajouter(nom, pos);
        if (TEXTE.has(nom)) {
            while (s[i] === ' ') i++;
            if (s[i] === '{') {
                i++;
                lireJusqua('}', pos);
                i++;
            }
            return;
        }
        if (nom === 'mathbb') {
            const a = lireArgument(pos);
            return ajouter([...a].map(c => DOUBLES[c] ?? c).join(''), pos);
        }
        if (nom === 'frac' || nom === 'dfrac' || nom === 'tfrac') {
            const haut = lireArgument(pos);
            const bas = lireArgument(pos);
            const entourer = (x: string) => (x.length > 1 && /[^\w.]/.test(x) ? `(${x})` : x);
            return ajouter(`${entourer(haut)}/${entourer(bas)}`, pos);
        }
        if (nom === 'sqrt') {
            let indice = '';
            if (s[i] === '[') {
                const fin = s.indexOf(']', i);
                indice = s.slice(i + 1, fin < 0 ? s.length : fin);
                i = fin < 0 ? s.length : fin + 1;
            }
            const a = lireArgument(pos);
            const racine = indice === '3' ? '∛' : indice === '4' ? '∜' : '√';
            return ajouter(`${racine}${a.length > 1 ? `(${a})` : a}`, pos);
        }
        if (nom === 'left' || nom === 'right' || nom === 'big' || nom === 'Big' || nom === 'bigg' || nom === 'Bigg') {
            while (s[i] === ' ') i++;
            if (s[i] === '.') { i++; return; }
            if (s[i] === '\\') { i++; return commande(lireNom(), pos); }
            if (i < s.length) ajouter(s[i++], pos);
            return;
        }
        if (nom === 'begin' || nom === 'end') { lireArgument(); return; }
        ajouter(nom, pos);
    };
    const lireJusqua = (fin: string | null, pos?: 'sub' | 'sup') => {
        while (i < s.length && s[i] !== fin) {
            const c = s[i];
            if (c === '{') {
                i++;
                lireJusqua('}', pos);
                i++;
            } else if (c === '^' || c === '_') {
                i++;
                const p = pos ?? (c === '^' ? 'sup' : 'sub');
                while (s[i] === ' ') i++;
                if (s[i] === '{') {
                    i++;
                    lireJusqua('}', p);
                    i++;
                } else if (s[i] === '\\') {
                    i++;
                    commande(lireNom(), p);
                } else if (i < s.length) {
                    ajouter(s[i++], p);
                }
            } else if (c === '\\') {
                i++;
                commande(lireNom(), pos);
            } else if (c === '&') {
                i++;
                ajouter(' ', pos);
            } else if (c === '~') {
                i++;
                ajouter(' ', pos);
            } else {
                ajouter(c, pos);
                i++;
            }
        }
    };
    lireJusqua(null);
    // Espaces doublés par les commandes d'espacement
    return morceaux.map(m => ({ ...m, t: m.t.replace(/ {2,}/g, ' ') })).filter(m => m.t !== '');
};

/** Une formule LaTeX en texte d'une ligne. */
export const texEnTexte = (tex: string): string => aplatir(texEnMorceaux(tex));
