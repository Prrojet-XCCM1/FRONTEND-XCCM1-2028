'use client';

import { useMemo } from 'react';

type Noeud = { id: string; label: string };
type Lien = { source: string; target: string };
type Place = Noeud & { x: number; y: number; niveau: number };

const LARGEUR = 200;
const HAUTEUR = 56;
const PAS_X = 260;
const PAS_Y = 72;
const MARGE = 24;
const COULEURS = ['#7c3aed', '#4f46e5', '#be185d', '#b45309', '#0f766e'];

/** Arbre de gauche à droite : chaque feuille a sa ligne, et un parent est au milieu de ses enfants. */
function placer(nodes: Noeud[], edges: Lien[]): Map<string, Place> {
    const enfants = new Map<string, string[]>();
    edges.forEach(e => enfants.set(e.source, [...(enfants.get(e.source) ?? []), e.target]));
    const aUnParent = new Set(edges.map(e => e.target));
    const parId = new Map(nodes.map(n => [n.id, n]));
    const places = new Map<string, Place>();
    const vus = new Set<string>();
    let ligne = 0;

    const visiter = (id: string, niveau: number): number | null => {
        const noeud = parId.get(id);
        // Le modèle peut relier un nœud à deux parents, ou faire une boucle : il n'est placé qu'une fois
        if (!noeud || vus.has(id)) return null;
        vus.add(id);
        const ys = (enfants.get(id) ?? []).map(e => visiter(e, niveau + 1)).filter((y): y is number => y !== null);
        const y = ys.length ? (ys[0] + ys[ys.length - 1]) / 2 : MARGE + PAS_Y * ligne++;
        places.set(id, { ...noeud, x: MARGE + niveau * PAS_X, y, niveau });
        return y;
    };

    nodes.filter(n => !aUnParent.has(n.id)).forEach(n => visiter(n.id, 0));
    nodes.forEach(n => visiter(n.id, 0)); // ceux qui sont dans une boucle sans racine
    return places;
}

export function MindMapGraph({ nodes, edges }: { nodes: Noeud[]; edges: Lien[] }) {
    const places = useMemo(() => placer(nodes, edges), [nodes, edges]);
    const toutes = [...places.values()];
    if (toutes.length === 0) return null;
    const largeur = Math.max(...toutes.map(p => p.x)) + LARGEUR + MARGE;
    const hauteur = Math.max(...toutes.map(p => p.y)) + HAUTEUR + MARGE;
    const couleur = (niveau: number) => COULEURS[niveau % COULEURS.length];

    return (
        <div className="max-h-[75vh] overflow-auto rounded-2xl border border-purple-100 dark:border-gray-700 bg-white dark:bg-gray-900">
            <svg width={largeur} height={hauteur} className="block mx-auto">
                {edges.map((e, i) => {
                    const de = places.get(e.source);
                    const a = places.get(e.target);
                    if (!de || !a) return null;
                    const [x1, y1, x2, y2] = [de.x + LARGEUR, de.y + HAUTEUR / 2, a.x, a.y + HAUTEUR / 2];
                    const milieu = (x1 + x2) / 2;
                    return (
                        <path key={i} d={`M ${x1} ${y1} C ${milieu} ${y1}, ${milieu} ${y2}, ${x2} ${y2}`} fill="none"
                            stroke={couleur(de.niveau)} strokeWidth="2" strokeOpacity="0.45" />
                    );
                })}
                {toutes.map(p => (
                    <g key={p.id}>
                        <rect x={p.x} y={p.y} width={LARGEUR} height={HAUTEUR} rx="12" fill={couleur(p.niveau)} />
                        <foreignObject x={p.x + 8} y={p.y} width={LARGEUR - 16} height={HAUTEUR}>
                            <div className="h-full flex items-center justify-center text-center">
                                <span className="text-[13px] font-semibold text-white leading-tight line-clamp-3" title={p.label}>{p.label}</span>
                            </div>
                        </foreignObject>
                    </g>
                ))}
            </svg>
        </div>
    );
}
