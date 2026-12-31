/**
 * Le PDF d'un cours, avec @react-pdf/renderer : texte en Unicode (polices DejaVu), coupures de page propres (un titre
 * ne reste pas seul en bas d'une page, un petit bloc de code ou une rangée de tableau ne se coupe pas), blocs de code,
 * tableaux, formules et images du contenu de l'éditeur.
 *
 * Chargé seulement au moment du téléchargement (voir DownloadPdf.tsx) : la bibliothèque et les polices sont lourdes.
 */
import React from 'react';
import { Document, Font, Image, Link, Page, pdf, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { JSONContent } from '@tiptap/core';
import type { CourseData, Chapter, Paragraph, Section, SubItem } from '@/types/course';
import { enCaracteresUnicode, sansTitreRepete, texEnMorceaux } from './contenu';
import { nombreDeColonnes, tableauDuNoeud, texteDuBloc, type Tableau } from './tableau';
import { libellesExport, type LibellesExport } from './libelles';

// ---------- polices ----------

let policesPretes = false;
const preparerPolices = () => {
    if (policesPretes) return;
    const base = `${window.location.origin}/fonts/dejavu`;
    Font.register({
        family: 'DejaVu',
        fonts: [
            { src: `${base}/DejaVuSansCondensed.ttf` },
            { src: `${base}/DejaVuSansCondensed-Bold.ttf`, fontWeight: 'bold' },
            { src: `${base}/DejaVuSansCondensed-Oblique.ttf`, fontStyle: 'italic' },
            { src: `${base}/DejaVuSansCondensed-BoldOblique.ttf`, fontWeight: 'bold', fontStyle: 'italic' },
        ],
    });
    Font.register({
        family: 'DejaVuMono',
        fonts: [
            { src: `${base}/DejaVuSansMono.ttf` },
            { src: `${base}/DejaVuSansMono-Bold.ttf`, fontWeight: 'bold' },
            // Pas d'italique en chasse fixe : le romain la remplace
            { src: `${base}/DejaVuSansMono.ttf`, fontStyle: 'italic' },
            { src: `${base}/DejaVuSansMono-Bold.ttf`, fontWeight: 'bold', fontStyle: 'italic' },
        ],
    });
    // Pas de césure à l'anglaise dans un texte français ; seuls les mots trop longs pour une ligne sont coupés
    Font.registerHyphenationCallback(mot => {
        if (mot.length <= 24) return [mot];
        const parts: string[] = [];
        for (let i = 0; i < mot.length; i += 16) parts.push(mot.slice(i, i + 16));
        return parts;
    });
    policesPretes = true;
};

// ---------- mise en page ----------

const MARGE = 54;
const COULEURS = {
    principal: '#5B21B6',
    partie: '#7C3AED',
    chapitre: '#059669',
    section: '#0284C7',
    paragraphe: '#EA580C',
    notion: '#DC2626',
    exercice: '#4F46E5',
    texte: '#1F2937',
    doux: '#6B7280',
    filet: '#E5E7EB',
    fond: '#F9FAFB',
    lien: '#4338CA',
};
const TAILLE = 10;
/**
 * Un interligne en points. @react-pdf multiplie mal un interligne sans unité avec les polices DejaVu (1,45 y donne
 * 2,6 fois la taille) ; sur la page, il ferait aussi disparaître le pied de page. Il est donc en points, sur chaque
 * texte.
 */
const interligne = (taille: number, facteur: number) => `${(taille * facteur).toFixed(2)}pt`;
const INTERLIGNE = interligne(TAILLE, 1.45);
const MONO = 8.4;
const LARGEUR_MONO = 0.602; // avance d'un caractère de DejaVu Sans Mono, en em

const s = StyleSheet.create({
    page: { paddingTop: 50, paddingBottom: 64, paddingHorizontal: MARGE, fontFamily: 'DejaVu', fontSize: TAILLE, color: COULEURS.texte },
    pied: { position: 'absolute', bottom: 26, left: MARGE, right: MARGE, flexDirection: 'row', justifyContent: 'space-between', fontSize: 7.5, color: '#9CA3AF', borderTopWidth: 0.5, borderTopColor: COULEURS.filet, paddingTop: 6 },
    paragraphe: { marginBottom: 5, lineHeight: INTERLIGNE },
    titrePage: { fontSize: 18, fontWeight: 'bold', color: COULEURS.principal, textAlign: 'center', marginBottom: 22 },
    partie: { fontSize: 17, fontWeight: 'bold', color: COULEURS.partie, marginBottom: 8, lineHeight: interligne(17, 1.25) },
    chapitre: { fontSize: 14, fontWeight: 'bold', color: COULEURS.chapitre, marginTop: 14, marginBottom: 6, lineHeight: interligne(14, 1.25) },
    section: { fontSize: 12.5, fontWeight: 'bold', color: COULEURS.section, marginTop: 10, marginBottom: 5, lineHeight: interligne(12.5, 1.25) },
    paragrapheTitre: { fontSize: 12, fontWeight: 'bold', color: COULEURS.paragraphe, marginTop: 10, marginBottom: 5, lineHeight: interligne(12, 1.25) },
    intro: { lineHeight: INTERLIGNE, fontStyle: 'italic', color: '#374151', backgroundColor: COULEURS.fond, borderLeftWidth: 3, paddingVertical: 6, paddingHorizontal: 9, marginBottom: 8 },
    notion: { borderLeftWidth: 2, borderLeftColor: '#FECACA', paddingLeft: 10, marginTop: 4, marginBottom: 10 },
    notionTitre: { fontSize: 11, fontWeight: 'bold', color: COULEURS.notion, marginBottom: 4 },
    h2: { fontSize: 11, fontWeight: 'bold', color: '#4C1D95', marginTop: 7, marginBottom: 3 },
    h3: { fontSize: 10.5, fontWeight: 'bold', color: '#5B21B6', marginTop: 6, marginBottom: 3 },
    h4: { fontSize: 10, fontWeight: 'bold', color: '#6D28D9', marginTop: 5, marginBottom: 2 },
    exercice: { backgroundColor: '#EEF2FF', borderWidth: 0.8, borderColor: '#C7D2FE', borderRadius: 4, paddingVertical: 9, paddingHorizontal: 11, marginTop: 6, marginBottom: 12 },
    exerciceTitre: { fontSize: 11, fontWeight: 'bold', color: COULEURS.exercice, marginBottom: 6 },
    code: { backgroundColor: '#F3F4F6', borderWidth: 0.6, borderColor: COULEURS.filet, borderRadius: 3, paddingVertical: 6, paddingHorizontal: 8, marginTop: 2, marginBottom: 7 },
    ligneCode: { fontFamily: 'DejaVuMono', fontSize: MONO, lineHeight: interligne(MONO, 1.35), color: '#111827' },
    langage: { fontFamily: 'DejaVuMono', fontSize: 6.5, color: COULEURS.doux, marginBottom: 2, textTransform: 'uppercase' },
    tableau: { borderWidth: 0.6, borderColor: '#D1D5DB', marginTop: 2, marginBottom: 8 },
    rangee: { flexDirection: 'row', borderBottomWidth: 0.6, borderBottomColor: '#D1D5DB' },
    cellule: { paddingVertical: 3.5, paddingHorizontal: 5, fontSize: 8.8, lineHeight: interligne(8.8, 1.3) },
    citation: { borderLeftWidth: 2.5, borderLeftColor: '#C4B5FD', paddingLeft: 9, marginBottom: 6, fontStyle: 'italic', color: '#4B5563' },
    puce: { width: 13 },
    formule: { textAlign: 'center', marginVertical: 5, fontSize: 11 },
});

// ---------- texte du contenu ----------

/** Les emojis : DejaVu n'en a pas, ils sortiraient en carrés. */
const propre = (t: string) => t.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '');

type Style = Record<string, string | number>;
type StyleTexte = Extract<React.ComponentProps<typeof Text>, { orphans?: number }>['style'];
/** Un contenu de l'éditeur, ou du texte simple pour les anciens cours. */
type Contenu = JSONContent | JSONContent[] | string | null | undefined;

const styleDesMarques = (marks: JSONContent['marks']): Style => {
    const st: Style = {};
    for (const m of marks ?? []) {
        if (m.type === 'bold') st.fontWeight = 'bold';
        else if (m.type === 'italic') st.fontStyle = 'italic';
        else if (m.type === 'strike') st.textDecoration = 'line-through';
        else if (m.type === 'underline') st.textDecoration = 'underline';
        else if (m.type === 'code') Object.assign(st, { fontFamily: 'DejaVuMono', fontSize: TAILLE * 0.88, backgroundColor: '#F3F4F6', color: '#BE185D' });
        else if (m.type === 'highlight') st.backgroundColor = m.attrs?.color || '#FEF08A';
        else if (m.type === 'textStyle' && m.attrs?.color) st.color = m.attrs.color;
    }
    return st;
};

/** Une formule : indices et exposants en caractères Unicode s'ils existent, sinon décalés et plus petits. */
const formule = (tex: string, cle: string | number) =>
    texEnMorceaux(tex).map((m, i) => {
        const unicode = enCaracteresUnicode(m);
        if (unicode !== null) return <Text key={`${cle}-${i}`}>{propre(unicode)}</Text>;
        return (
            <Text key={`${cle}-${i}`} style={{ verticalAlign: m.pos === 'sup' ? 'super' : 'sub' } as StyleTexte}>
                {propre(m.t)}
            </Text>
        );
    });

/** Le texte d'un paragraphe, avec sa mise en forme. */
const enLigne = (nodes: JSONContent[] | undefined): React.ReactNode[] =>
    (nodes ?? []).map((n, i) => {
        if (n.type === 'text') {
            const texte = propre(n.text ?? '');
            const lien = n.marks?.find(m => m.type === 'link')?.attrs?.href;
            const st = styleDesMarques(n.marks);
            if (lien) {
                return <Link key={i} src={lien} style={{ ...st, color: COULEURS.lien, textDecoration: 'underline' }}>{texte}</Link>;
            }
            return Object.keys(st).length ? <Text key={i} style={st}>{texte}</Text> : texte;
        }
        if (n.type === 'hardBreak') return '\n';
        if (n.type === 'math') return <Text key={i}>{formule(String(n.attrs?.tex ?? ''), i)}</Text>;
        if (n.content) return <Text key={i}>{enLigne(n.content)}</Text>;
        return null;
    });

// ---------- blocs du contenu ----------

export interface ImageChargee { data: string; w: number; h: number }

interface Contexte {
    largeur: number; // largeur disponible, en points
    images: Map<string, ImageChargee>;
    libelles: LibellesExport;
}

/** Les lignes d'un bloc de code, coupées à la largeur de la colonne, l'indentation gardée. */
const lignesDeCode = (texte: string, largeur: number): string[] => {
    const max = Math.max(20, Math.floor((largeur - 16) / (MONO * LARGEUR_MONO)));
    const lignes: string[] = [];
    for (const brute of texte.replace(/\t/g, '    ').replace(/\s+$/, '').split('\n')) {
        let reste = brute;
        let suite = false;
        do {
            const morceau = (suite ? '  ' : '') + reste.slice(0, suite ? max - 2 : max);
            reste = reste.slice(suite ? max - 2 : max);
            // Les espaces de tête deviennent insécables : sinon ils disparaîtraient
            lignes.push(morceau.replace(/^ +/, m => '\u00A0'.repeat(m.length)) || '\u00A0');
            suite = true;
        } while (reste.length > 0);
    }
    return lignes;
};

const BlocDeCode = ({ texte, langage, largeur }: { texte: string; langage?: string | null; largeur: number }) => {
    const lignes = lignesDeCode(propre(texte), largeur);
    return (
        // Un petit bloc ne se coupe pas entre deux pages ; un long passe d'une page à l'autre, ligne par ligne
        <View style={s.code} wrap={lignes.length > 12}>
            {langage ? <Text style={s.langage}>{langage}</Text> : null}
            {lignes.map((l, i) => <Text key={i} style={s.ligneCode}>{l}</Text>)}
        </View>
    );
};

const BlocTableau = ({ tableau }: { tableau: Tableau }) => {
    const colonnes = nombreDeColonnes(tableau);
    // Chaque colonne a la place de son texte le plus long, dans certaines limites
    const poids = Array.from({ length: colonnes }, (_, c) => {
        const longueurs = [tableau.entetes ?? [], ...tableau.lignes].map(r => Math.max(...(r[c] ?? '').split('\n').map(x => x.length)));
        return Math.min(40, Math.max(6, ...longueurs));
    });
    const total = poids.reduce((a, b) => a + b, 0);
    const rangee = (cellules: string[], entete: boolean, cle: string, derniere: boolean) => (
        <View key={cle} style={[s.rangee, entete ? { backgroundColor: '#F3F4F6' } : {}, derniere ? { borderBottomWidth: 0 } : {}]} wrap={false}>
            {poids.map((p, c) => (
                <View key={c} style={{ width: `${(p / total) * 100}%`, borderLeftWidth: c ? 0.6 : 0, borderLeftColor: '#D1D5DB' }}>
                    <Text style={[s.cellule, entete ? { fontWeight: 'bold' } : {}]}>{propre(cellules[c] ?? '')}</Text>
                </View>
            ))}
        </View>
    );
    return (
        <View style={s.tableau}>
            {tableau.entetes ? rangee(tableau.entetes, true, 'e', tableau.lignes.length === 0) : null}
            {tableau.lignes.map((l, i) => rangee(l, false, `l${i}`, i === tableau.lignes.length - 1))}
        </View>
    );
};

const BlocImage = ({ node, ctx }: { node: JSONContent; ctx: Contexte }) => {
    const img = ctx.images.get(node.attrs?.src);
    if (!img) return null;
    let largeur = img.w * 0.75;
    const demande = parseFloat(String(node.attrs?.width ?? ''));
    if (demande > 0 && String(node.attrs?.width).endsWith('%')) largeur = (ctx.largeur * demande) / 100;
    else if (demande > 0) largeur = demande * 0.75;
    largeur = Math.min(largeur, ctx.largeur);
    let hauteur = (largeur * img.h) / img.w;
    if (hauteur > 560) { largeur = (largeur * 560) / hauteur; hauteur = 560; }
    // eslint-disable-next-line jsx-a11y/alt-text -- une image de PDF n'a pas de texte de remplacement
    return <Image src={img.data} style={{ width: largeur, height: hauteur, marginVertical: 5, alignSelf: 'center' }} />;
};

const Liste = ({ node, ctx }: { node: JSONContent; ctx: Contexte }) => {
    const ordonnee = node.type === 'orderedList';
    const debut = Number(node.attrs?.start ?? 1);
    return (
        <View style={{ marginBottom: 5 }}>
            {(node.content ?? []).map((item, i) => (
                <View key={i} style={{ flexDirection: 'row', marginBottom: 1.5 }}>
                    <Text style={s.puce}>{ordonnee ? `${debut + i}.` : '•'}</Text>
                    <View style={{ flex: 1 }}>{blocs(item.content, { ...ctx, largeur: ctx.largeur - 13 }, true)}</View>
                </View>
            ))}
        </View>
    );
};

const longueur = (n: JSONContent | undefined): number =>
    n?.type === 'text' ? (n.text ?? '').length : (n?.content ?? []).reduce((t, c) => t + longueur(c), 0);

/** Vrai si le bloc annonce le suivant : un titre, ou une phrase qui finit par « : ». */
const annonce = (n: JSONContent): boolean =>
    n.type === 'heading' || (n.type === 'paragraph' && /:\s*$/.test(texteDe(n)));
const texteDe = (n: JSONContent | undefined): string =>
    n?.type === 'text' ? n.text ?? '' : (n?.content ?? []).map(texteDe).join('');

/** Vrai si le bloc est assez court pour ne pas être coupé entre deux pages. */
const court = (n: JSONContent): boolean => {
    switch (n.type) {
        case 'heading': return true;
        case 'paragraph': return longueur(n) < 700;
        case 'bulletList':
        case 'orderedList': return (n.content?.length ?? 0) <= 6 && longueur(n) < 700;
        case 'codeBlock': {
            const tableau = tableauDuNoeud(n);
            return tableau ? tableau.lignes.length <= 8 : texteDuBloc(n).split('\n').length <= 12;
        }
        case 'blockquote': return longueur(n) < 500;
        case 'image':
        case 'horizontalRule': return true;
        default: return false;
    }
};

/**
 * Les blocs d'un contenu de l'éditeur. Un titre, ou une phrase qui annonce la suite, reste sur la même page que le
 * bloc qui le suit quand celui-ci est court : ils sont mis ensemble dans un groupe qui ne se coupe pas. L'entête
 * (le titre d'une notion ou d'un exercice) ouvre le premier groupe.
 */
export const blocs = (content: JSONContent | JSONContent[] | null | undefined, ctx: Contexte, serre = false, entete?: React.ReactNode): React.ReactNode[] => {
    const nodes: JSONContent[] = (Array.isArray(content) ? content : content ? [content] : []).filter(Boolean);
    const sortie: React.ReactNode[] = [];
    let i = 0;
    let premier = true;
    while (i < nodes.length || (premier && entete)) {
        const groupe: React.ReactNode[] = [];
        if (premier && entete) groupe.push(<React.Fragment key="entete">{entete}</React.Fragment>);
        let lier = premier && Boolean(entete);
        premier = false;
        while (i < nodes.length) {
            const n = nodes[i];
            if (groupe.length > 0 && !(lier && court(n))) break;
            groupe.push(bloc(n, i, ctx, serre));
            lier = annonce(n);
            i++;
            if (!lier) break;
        }
        sortie.push(groupe.length > 1
            ? <View key={`g${i}`} wrap={false}>{groupe}</View>
            : <React.Fragment key={`g${i}`}>{groupe}</React.Fragment>);
    }
    return sortie;
};

/** Un bloc du contenu de l'éditeur. */
const bloc = (n: JSONContent, i: number, ctx: Contexte, serre: boolean): React.ReactNode => {
        switch (n?.type) {
            case 'paragraph': {
                const enfants = n.content ?? [];
                if (enfants.length === 0) return null;
                // Une formule seule sur sa ligne est centrée
                if (enfants.length === 1 && enfants[0].type === 'math') {
                    return <Text key={i} style={s.formule}>{formule(String(enfants[0].attrs?.tex ?? ''), i)}</Text>;
                }
                const images = enfants.filter(c => c.type === 'image');
                if (images.length) return <View key={i}>{images.map((im, j) => <BlocImage key={j} node={im} ctx={ctx} />)}</View>;
                return <Text key={i} style={[s.paragraphe, serre ? { marginBottom: 1.5 } : {}, n.attrs?.textAlign && n.attrs.textAlign !== 'left' ? { textAlign: n.attrs.textAlign } : {}]}>{enLigne(enfants)}</Text>;
            }
            case 'heading': {
                const niveau = Number(n.attrs?.level ?? 2);
                const st = niveau <= 2 ? s.h2 : niveau === 3 ? s.h3 : s.h4;
                return <Text key={i} style={st} minPresenceAhead={40}>{enLigne(n.content)}</Text>;
            }
            case 'bulletList':
            case 'orderedList':
                return <Liste key={i} node={n} ctx={ctx} />;
            case 'codeBlock': {
                const tableau = tableauDuNoeud(n);
                if (tableau) return <BlocTableau key={i} tableau={tableau} />;
                return <BlocDeCode key={i} texte={texteDuBloc(n)} langage={n.attrs?.language} largeur={ctx.largeur} />;
            }
            case 'blockquote': {
                // L'éditeur range une image et sa légende dans une citation
                const avecImage = (n.content ?? []).some(c => c.type === 'image');
                if (avecImage) return <View key={i} style={{ alignItems: 'center', marginBottom: 6 }}>{blocs(n.content, ctx)}</View>;
                return <View key={i} style={s.citation}>{blocs(n.content, { ...ctx, largeur: ctx.largeur - 12 })}</View>;
            }
            case 'image':
                return <BlocImage key={i} node={n} ctx={ctx} />;
            case 'horizontalRule':
                return <View key={i} style={{ borderBottomWidth: 0.6, borderBottomColor: COULEURS.filet, marginVertical: 8 }} />;
            case 'exercice':
                return <BlocExercice key={i} titre={n.attrs?.title} contenu={n.content} ctx={ctx} />;
            case 'notion':
                return <BlocNotion key={i} titre={n.attrs?.title} contenu={n.content} ctx={ctx} />;
            case 'text':
                return <Text key={i} style={s.paragraphe}>{enLigne([n])}</Text>;
            default:
                return n?.content ? <View key={i}>{blocs(n.content, ctx, serre)}</View> : null;
        }
};

/** Un contenu qui peut aussi être du texte simple. */
const contenuOuTexte = (contenu: Contenu, ctx: Contexte, entete?: React.ReactNode): React.ReactNode[] => {
    if (!contenu) return entete ? [<React.Fragment key="entete">{entete}</React.Fragment>] : [];
    if (typeof contenu === 'string') {
        const t = contenu.trim();
        if (t.startsWith('[') || t.startsWith('{')) {
            try { return blocs(JSON.parse(t), ctx, false, entete); } catch { /* du texte */ }
        }
        const lignes = t.split(/\n+/).filter(Boolean).map(l => ({ type: 'paragraph', content: [{ type: 'text', text: l }] }));
        return blocs(lignes, ctx, false, entete);
    }
    return blocs(contenu, ctx, false, entete);
};

const aDuTexte = (contenu: Contenu): boolean => {
    if (!contenu) return false;
    if (typeof contenu === 'string') return contenu.trim() !== '';
    if (Array.isArray(contenu)) return contenu.some(aDuTexte);
    if (contenu.type === 'text') return Boolean(contenu.text?.trim());
    if (['image', 'math', 'codeBlock', 'horizontalRule'].includes(contenu.type ?? '')) return true;
    return aDuTexte(contenu.content);
};

// ---------- éléments du cours ----------

const Intro = ({ texte, couleur }: { texte?: string; couleur: string }) =>
    texte && texte.trim() ? (
        <View style={[s.intro, { borderLeftColor: couleur }]} wrap={texte.length > 900}>
            <Text>{propre(texte.trim())}</Text>
        </View>
    ) : null;

const BlocNotion = ({ titre, contenu, ctx }: { titre?: string; contenu: Contenu; ctx: Contexte }) => {
    if (!aDuTexte(contenu) && !titre) return null;
    return (
        <View style={s.notion}>
            {contenuOuTexte(sansTitreRepete(contenu, titre), { ...ctx, largeur: ctx.largeur - 12 },
                titre ? <Text style={s.notionTitre}>{propre(titre)}</Text> : undefined)}
        </View>
    );
};

interface Question { text: string; options?: string[] }

const BlocExercice = ({ titre, contenu, questions, ctx }: { titre?: string; contenu: Contenu; questions?: Question[]; ctx: Contexte }) => {
    if (!aDuTexte(contenu) && !questions?.length) return null;
    const interieur = { ...ctx, largeur: ctx.largeur - 24 };
    return (
        <View style={s.exercice}>
            {contenuOuTexte(sansTitreRepete(contenu, titre), interieur,
                <Text style={s.exerciceTitre}>{propre(ctx.libelles.etiquette(ctx.libelles.exercice, titre || ctx.libelles.exerciceSansTitre))}</Text>)}
            {(questions ?? []).map((q, i) => (
                <View key={i} style={{ marginTop: 4 }} wrap={false}>
                    <Text style={{ fontWeight: 'bold', lineHeight: INTERLIGNE }}>{propre(`${i + 1}. ${q.text}`)}</Text>
                    {(q.options ?? []).map((o, j) => (
                        <Text key={j} style={{ marginLeft: 14, lineHeight: INTERLIGNE }}>{propre(`${String.fromCharCode(97 + j)}) ${o}`)}</Text>
                    ))}
                </View>
            ))}
        </View>
    );
};

type ExerciceLu = { title?: string; content?: Contenu; questions?: Question[] };

const Exercices = ({ liste, ancien, ancienContenu, ctx }: { liste?: ExerciceLu[]; ancien?: ExerciceLu; ancienContenu?: Contenu; ctx: Contexte }) => {
    if (liste && liste.length) return <>{liste.map((e, i) => <BlocExercice key={i} titre={e.title} contenu={e.content} questions={e.questions} ctx={ctx} />)}</>;
    if (ancien || ancienContenu) return <BlocExercice titre={ancien?.title} contenu={ancienContenu} questions={ancien?.questions} ctx={ctx} />;
    return null;
};

/** Un repère du sommaire : il note la page où il tombe. */
const Repere = ({ cle, noter }: { cle: string; noter: (cle: string, page: number) => void }) => (
    <Text style={{ fontSize: 1, color: '#FFFFFF' }} render={({ pageNumber }) => { noter(cle, pageNumber); return ' '; }} />
);

const BlocParagraphe = ({ p, numero, cle, ctx, noter }: { p: Paragraph; numero: number; cle: string; ctx: Contexte; noter: (c: string, n: number) => void }) => {
    const sous = { ...ctx, largeur: ctx.largeur - 10 };
    return (
        <View style={{ marginBottom: 6 }}>
            {p.title ? (
                <View id={cle} minPresenceAhead={70}>
                    <Repere cle={cle} noter={noter} />
                    <Text style={s.paragrapheTitre}>{propre(`${numero}. ${p.title}`)}</Text>
                </View>
            ) : null}
            <View style={{ paddingLeft: 10 }}>
                <Intro texte={p.introduction} couleur="#FB923C" />
                {contenuOuTexte(p.content, sous)}
                {p.subItems && p.subItems.length > 0
                    ? p.subItems.map((sub: SubItem, i: number) => {
                        if (sub.type === 'notion') {
                            const d = typeof sub.data === 'string' ? { title: '', plainText: sub.data } : sub.data;
                            return <BlocNotion key={i} titre={d.title} contenu={d.content ?? d.plainText} ctx={sous} />;
                        }
                        if (sub.type === 'exercise') return <BlocExercice key={i} titre={sub.data?.title} contenu={sub.data?.content} questions={sub.data?.questions} ctx={sous} />;
                        return null;
                    })
                    : (
                        <>
                            {(p.notions ?? []).map((n, i) => <BlocNotion key={i} contenu={n} ctx={sous} />)}
                            <Exercices liste={p.exercises} ancien={p.exercise} ancienContenu={p.exerciseContent} ctx={sous} />
                        </>
                    )}
            </View>
        </View>
    );
};

const debutDeSection = (chapitre: Chapter, i: number) => {
    const section = chapitre.paragraphs[i].section;
    return !!section && section !== chapitre.paragraphs[i - 1]?.section;
};

const titrePartie = (section: Section, i: number, l: LibellesExport) =>
    section.title ? l.etiquette(`${l.partie} ${i + 1}`, section.title.toUpperCase()) : `${l.partie} ${i + 1}`;
const titreChapitre = (chapitre: Chapter, i: number, l: LibellesExport) =>
    chapitre.title ? l.etiquette(`${l.chapitre} ${i + 1}`, chapitre.title) : `${l.chapitre} ${i + 1}`;

// ---------- document ----------

interface Options {
    orientation: 'portrait' | 'landscape';
    images: Map<string, ImageChargee>;
    pages: Map<string, number>; // la page de chaque repère, connue au second passage
    noter: (cle: string, page: number) => void;
    libelles: LibellesExport;
}

const LigneSommaire = ({ cle, texte, niveau, couleur, pages }: { cle: string; texte: string; niveau: number; couleur: string; pages: Map<string, number> }) => (
    <Link src={`#${cle}`} style={{ textDecoration: 'none' }}>
        <View style={{ flexDirection: 'row', marginLeft: niveau * 16, marginTop: niveau === 0 ? 9 : 3 }} wrap={false}>
            <Text style={{ flex: 1, color: couleur, fontWeight: niveau < 2 ? 'bold' : 'normal', fontSize: niveau === 0 ? 11.5 : niveau === 1 ? 10.5 : 10 }}>{propre(texte)}</Text>
            <Text style={{ width: 30, textAlign: 'right', color: COULEURS.doux, fontSize: 9.5 }}>{pages.get(cle) ?? ''}</Text>
        </View>
    </Link>
);

const DocumentCours = ({ cours, o }: { cours: CourseData; o: Options }) => {
    const largeurPage = o.orientation === 'landscape' ? 842 : 595;
    const l = o.libelles;
    const ctx: Contexte = { largeur: largeurPage - 2 * MARGE, images: o.images, libelles: l };
    const date = new Date().toLocaleDateString(l.formatDate);
    const titreCourt = cours.title.length > 40 ? `${cours.title.slice(0, 40)}…` : cours.title;
    const sections = cours.sections ?? [];
    const couverture = o.images.get(cours.image);
    const aIntro = aDuTexte(cours.introduction);
    const aConclusion = aDuTexte(cours.conclusion);

    // La page de garde n'a pas de pied de page
    const pied = (
        <View style={s.pied} fixed>
            <Text>{propre(titreCourt)}</Text>
            <Text>{date}</Text>
            <Text render={({ pageNumber, totalPages }) => l.page(pageNumber, totalPages)} />
        </View>
    );

    return (
        <Document title={cours.title} author={cours.author?.name} subject={cours.category} creator="XCCM1" producer="XCCM1" language={l.langue}>
            {/* Page de garde */}
            <Page size="A4" orientation={o.orientation} style={[s.page, { paddingTop: 0, paddingBottom: 0 }]}>
                <View style={{ position: 'absolute', top: 28, left: 28, right: 28, bottom: 28, borderWidth: 2, borderColor: COULEURS.principal, borderRadius: 6 }} />
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 }}>
                    {couverture ? (
                        // eslint-disable-next-line jsx-a11y/alt-text -- une image de PDF n'a pas de texte de remplacement
                        <Image src={couverture.data} style={{ width: 300, height: Math.min(200, (300 * couverture.h) / couverture.w), objectFit: 'cover', marginBottom: 34, borderWidth: 1, borderColor: COULEURS.principal }} />
                    ) : null}
                    <Text style={{ fontSize: 28, fontWeight: 'bold', color: COULEURS.principal, textAlign: 'center', lineHeight: interligne(28, 1.2) }}>{propre(cours.title.toUpperCase())}</Text>
                    <View style={{ width: 180, borderBottomWidth: 3, borderBottomColor: COULEURS.principal, marginVertical: 24 }} />
                    <Text style={{ fontSize: 13, fontWeight: 'bold', color: COULEURS.doux, letterSpacing: 1 }}>{propre((cours.category || l.categorieParDefaut).toUpperCase())}</Text>
                </View>
                <View style={{ alignItems: 'center', marginBottom: 70 }}>
                    {cours.author?.name ? <Text style={{ fontWeight: 'bold', marginBottom: 6 }}>{propre(l.etiquette(l.auteur, cours.author.name))}</Text> : null}
                    <Text style={{ fontSize: 9, color: COULEURS.doux }}>{l.genereLe(date)}</Text>
                </View>
            </Page>

            {/* Sommaire */}
            {sections.length > 0 ? (
                <Page size="A4" orientation={o.orientation} style={s.page}>
                    {pied}
                    <Text style={s.titrePage}>{l.sommaire}</Text>
                    {sections.map((section, si) => (
                        <View key={si}>
                            <LigneSommaire cle={`p${si}`} texte={titrePartie(section, si, l)} niveau={0} couleur={COULEURS.partie} pages={o.pages} />
                            {(section.chapters ?? []).map((ch, ci) => (
                                <View key={ci}>
                                    <LigneSommaire cle={`p${si}c${ci}`} texte={titreChapitre(ch, ci, l)} niveau={1} couleur={COULEURS.chapitre} pages={o.pages} />
                                    {(ch.paragraphs ?? []).map((p, pi) => (
                                        <View key={pi}>
                                            {debutDeSection(ch, pi) && p.section?.title ? (
                                                <Text style={{ marginLeft: 32, marginTop: 3, color: COULEURS.section, fontWeight: 'bold', fontSize: 10 }}>{propre(p.section.title)}</Text>
                                            ) : null}
                                            {p.title ? <LigneSommaire cle={`p${si}c${ci}g${pi}`} texte={`${pi + 1}. ${p.title}`} niveau={2} couleur={COULEURS.paragraphe} pages={o.pages} /> : null}
                                        </View>
                                    ))}
                                </View>
                            ))}
                            {(section.paragraphs ?? []).map((p, pi) => (
                                p.title ? <LigneSommaire key={pi} cle={`p${si}g${pi}`} texte={`${pi + 1}. ${p.title}`} niveau={1} couleur={COULEURS.paragraphe} pages={o.pages} /> : null
                            ))}
                        </View>
                    ))}
                </Page>
            ) : null}

            {/* Le cours */}
            <Page size="A4" orientation={o.orientation} style={s.page}>
                {pied}
                {aIntro ? (
                    <View>
                        <Text style={s.titrePage}>{l.introduction}</Text>
                        {contenuOuTexte(cours.introduction, ctx)}
                    </View>
                ) : null}

                {sections.map((section, si) => (
                    <View key={si} break={aIntro || si > 0}>
                        <View id={`p${si}`}>
                            <Repere cle={`p${si}`} noter={o.noter} />
                            <Text style={s.partie}>{propre(titrePartie(section, si, l))}</Text>
                        </View>
                        <Intro texte={section.introduction} couleur={COULEURS.partie} />
                        <View style={{ borderBottomWidth: 1, borderBottomColor: COULEURS.partie, marginBottom: 8 }} />

                        {(section.chapters ?? []).map((ch, ci) => (
                            <View key={ci}>
                                <View id={`p${si}c${ci}`} minPresenceAhead={90}>
                                    <Repere cle={`p${si}c${ci}`} noter={o.noter} />
                                    <Text style={s.chapitre}>{propre(titreChapitre(ch, ci, l))}</Text>
                                </View>
                                <Intro texte={ch.introduction} couleur={COULEURS.chapitre} />
                                {(ch.paragraphs ?? []).map((p, pi) => (
                                    <View key={pi}>
                                        {debutDeSection(ch, pi) ? (
                                            <View>
                                                {p.section?.title ? <Text style={s.section} minPresenceAhead={80}>{propre(p.section.title)}</Text> : null}
                                                <Intro texte={p.section?.introduction} couleur={COULEURS.section} />
                                            </View>
                                        ) : null}
                                        <BlocParagraphe p={p} numero={pi + 1} cle={`p${si}c${ci}g${pi}`} ctx={ctx} noter={o.noter} />
                                    </View>
                                ))}
                                <Exercices liste={ch.exercises} ancien={ch.exercise} ancienContenu={ch.exerciseContent} ctx={ctx} />
                            </View>
                        ))}

                        {(section.paragraphs ?? []).map((p, pi) => (
                            <BlocParagraphe key={pi} p={p} numero={pi + 1} cle={`p${si}g${pi}`} ctx={ctx} noter={o.noter} />
                        ))}
                        <Exercices liste={section.exercises} ancien={section.exercise} ancienContenu={section.exerciseContent} ctx={ctx} />
                    </View>
                ))}

                {aConclusion ? (
                    <View break>
                        <Text style={[s.partie, { color: COULEURS.principal }]}>{l.conclusion}</Text>
                        <View style={{ borderBottomWidth: 1, borderBottomColor: COULEURS.principal, marginBottom: 10 }} />
                        {contenuOuTexte(cours.conclusion, ctx)}
                    </View>
                ) : null}

                {cours.learningObjectives && cours.learningObjectives.length > 0 ? (
                    <View style={{ marginTop: 14 }} wrap={false}>
                        <Text style={s.chapitre}>{l.objectifs}</Text>
                        {cours.learningObjectives.map((obj, i) => (
                            <View key={i} style={{ flexDirection: 'row' }}>
                                <Text style={s.puce}>•</Text>
                                <Text style={{ flex: 1 }}>{propre(obj)}</Text>
                            </View>
                        ))}
                    </View>
                ) : null}
            </Page>
        </Document>
    );
};

// ---------- images ----------

const sourcesDesImages = (cours: CourseData): string[] => {
    const sources = new Set<string>();
    const parcourir = (o: unknown) => {
        if (!o || typeof o !== 'object') return;
        if (Array.isArray(o)) { o.forEach(parcourir); return; }
        const n = o as JSONContent;
        if (n.type === 'image' && typeof n.attrs?.src === 'string') sources.add(n.attrs.src);
        Object.values(o).forEach(v => { if (v && typeof v === 'object') parcourir(v); });
    };
    parcourir(cours.sections);
    parcourir(cours.introduction);
    parcourir(cours.conclusion);
    if (cours.image) sources.add(cours.image);
    return [...sources];
};

/** Une image en PNG ou JPEG (les seuls formats du PDF), avec sa taille. Null si elle ne se charge pas. */
const chargerImage = (src: string): Promise<ImageChargee | null> => new Promise(resolve => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
        const w = img.naturalWidth || 300;
        const h = img.naturalHeight || 200;
        if (/^data:image\/(png|jpe?g);/i.test(src)) return resolve({ data: src, w, h });
        try {
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            canvas.getContext('2d')!.drawImage(img, 0, 0);
            resolve({ data: canvas.toDataURL('image/png'), w, h });
        } catch {
            resolve(null); // image d'un autre site qui refuse d'être relue
        }
    };
    img.onerror = () => resolve(null);
    img.src = src;
});

// ---------- point d'entrée ----------

/** Le PDF du cours. Deux passages : le premier trouve la page de chaque titre, le second les écrit dans le sommaire. */
export const coursEnPdf = async (cours: CourseData, orientation: 'p' | 'l' = 'p', locale?: string): Promise<Blob> => {
    preparerPolices();
    const images = new Map<string, ImageChargee>();
    await Promise.all(sourcesDesImages(cours).map(async src => {
        const img = await chargerImage(src);
        if (img) images.set(src, img);
    }));
    const pages = new Map<string, number>();
    const options = (noter: Options['noter'], connues: Map<string, number>): Options => ({
        orientation: orientation === 'l' ? 'landscape' : 'portrait', images, pages: connues, noter, libelles: libellesExport(locale),
    });
    const avecSommaire = (cours.sections ?? []).length > 0;
    if (avecSommaire) {
        // Les numéros du sommaire ne changent pas sa hauteur : les pages trouvées restent justes au second passage
        await pdf(<DocumentCours cours={cours} o={options((c, n) => { pages.set(c, n); }, new Map())} />).toBlob();
    }
    return pdf(<DocumentCours cours={cours} o={options(() => {}, pages)} />).toBlob();
};
