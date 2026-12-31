'use client';

/**
 * Travail à plusieurs sur un cours, par le STOMP du backend :
 * - un verrou par élément : celui qu'on modifie est bloqué chez les autres, qui voient qui l'a ;
 * - les curseurs des autres ;
 * - l'annonce SAVED du serveur après chaque enregistrement d'un élément, relayée à l'éditeur (événement
 *   « xccm:element-enregistre », reçu par SynchroCours), qui relit alors cet élément.
 *
 * Le texte ne passe plus par ici : chaque éditeur l'enregistre lui-même, élément par élément.
 *
 * Dans une branche, ou en lecture seule, seules les annonces SAVED servent : la version officielle peut changer ce que
 * la branche n'a pas changé. Ni verrou ni curseur : ils désignent des places dans la version officielle.
 */

import React, { useEffect, useState, useRef } from 'react';
import { useCollaboration } from '@/contexts/CollaborationContext';
import { useAuth } from '@/contexts/AuthContext';
import { Editor } from '@tiptap/react';
import RemoteCursor from './RemoteCursor';
import throttle from 'lodash.throttle';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import { Transaction } from '@tiptap/pm/state';
import {
    ElementLock, elementAt, elementKey, elementLocksKey, elementLocksPlugin, findLock, touchedElements,
} from '@/extensions/elementLocks';

/** Message reçu du serveur (CollaborationMessage.java). */
interface CollabMessage {
    type: string;
    content?: string;
    nodeId?: string;
    nodeKey?: string;
    expiresIn?: number;
    payload?: {
        nodeId?: string; authorId?: string; userName?: string; color?: string; x?: number; y?: number;
        version?: number; structural?: boolean;
    };
}

interface RemoteCursorInfo {
    authorId: string;
    userName: string;
    x: number;
    y: number;
    color: string;
}

/** Personne déjà là à notre arrivée (PresenceMessage.java). */
interface PresentPerson {
    userId: string;
    userName: string;
    nodeId?: string;
    nodeKey?: string;
    expiresIn?: number;
}

const DEFAULT_LOCK_SECONDS = 120;
/** Le verrou est redemandé à ce rythme, seulement si l'enseignant travaille. Sinon il expire. */
const LOCK_RENEWAL_MS = 40_000;

const COLORS = ['#8B5CF6', '#F59E0B', '#10B981', '#EF4444', '#3B82F6', '#EC4899'];

const showRefusal = (message: string) => {
    toast.error(message, { id: 'element-verrouille' });
};

interface CollaborationSyncProps {
    editorInstance?: Editor | null;
    /** Vrai dans une branche ou en lecture seule : seulement les annonces SAVED. */
    annoncesSeulement?: boolean;
}

export default function CollaborationSync({ editorInstance, annoncesSeulement = false }: CollaborationSyncProps) {
    const { stompClient, isConnected, courseId } = useCollaboration();
    const { user } = useAuth();
    const t = useTranslations('editor.collabLocks');
    /** Les écouteurs posés une fois lisent la langue du moment. */
    const tRef = useRef(t);
    useEffect(() => { tRef.current = t; }, [t]);

    const safePublish = (opts: { destination: string; body: string }) => {
        try {
            if (stompClient?.connected) stompClient.publish(opts);
        } catch { /* WS non connecté : on ignore silencieusement */ }
    };

    const [lockedNodes, setLockedNodes] = useState<ElementLock[]>([]);
    const lockedNodesRef = useRef<ElementLock[]>([]);
    useEffect(() => {
        lockedNodesRef.current = lockedNodes;
    }, [lockedNodes]);
    const [remoteCursors, setRemoteCursors] = useState<Map<string, RemoteCursorInfo>>(new Map());

    // Un visiteur sans compte a quand même un identifiant, pour reconnaître ses propres messages
    const [anonymousId] = useState(() => `anon-${Math.random().toString(36).slice(2, 11)}`);
    const sessionId = useRef(anonymousId);
    const lastLockedNodeIdRef = useRef<string | null>(null);
    const lastLockAtRef = useRef(0);

    // ─── Messages reçus ─────────────────────────────────────────────────────────
    useEffect(() => {
        if (!isConnected || !stompClient || !courseId) return;
        const myId = user?.id || sessionId.current;

        const addLock = (message: CollabMessage) => {
            const lockInfo = message.payload || {};
            const nodeId = lockInfo.nodeId || message.nodeId;
            if (!nodeId) return;
            const lock: ElementLock = {
                nodeId,
                nodeKey: message.nodeKey,
                userName: (lockInfo.userName || '').trim() || tRef.current('someone'),
                color: lockInfo.color || '#A855F7',
                until: Date.now() + (message.expiresIn ?? DEFAULT_LOCK_SECONDS) * 1000,
            };
            const mineId = lastLockedNodeIdRef.current;
            if (mineId && (mineId === nodeId || elementKey(mineId) === message.nodeKey)) lastLockedNodeIdRef.current = null;
            setLockedNodes(prev => [...prev.filter(l => l.nodeId !== nodeId && l.nodeKey !== (message.nodeKey ?? '')), lock]);
        };

        const handleAction = (action: CollabMessage) => {
            const type = action.type;
            const info = action.payload || {};

            if (type === 'SAVED') {
                // Envoyé par le serveur : SynchroCours décide s'il faut relire l'élément ou l'arbre
                window.dispatchEvent(new CustomEvent('xccm:element-enregistre', {
                    detail: { nodeKey: action.nodeKey, payload: info },
                }));
                return;
            }
            if (info.authorId === myId || annoncesSeulement) return;

            if (type === 'LOCK') {
                addLock(action);
            } else if (type === 'UNLOCK') {
                const id = info.nodeId || action.nodeId;
                setLockedNodes(prev => prev.filter(l => l.nodeId !== id && l.nodeKey !== (action.nodeKey ?? '')));
            } else if (type === 'CURSOR') {
                if (info.authorId && info.x !== undefined && info.y !== undefined) {
                    const cursor: RemoteCursorInfo = {
                        authorId: info.authorId, userName: info.userName ?? '', x: info.x, y: info.y, color: info.color ?? '#A855F7',
                    };
                    setRemoteCursors(prev => new Map(prev).set(cursor.authorId, cursor));
                }
            }
        };

        const subMain = stompClient.subscribe(`/topic/projet/${courseId}`, (message) => {
            try { handleAction(JSON.parse(message.body)); } catch (e) { console.error(e); }
        });

        const subPresents = stompClient.subscribe(`/app/projet/${courseId}/presents`, (message) => {
            if (annoncesSeulement) return;
            try {
                JSON.parse(message.body).filter((p: PresentPerson) => p.nodeId && p.userId !== myId)
                    .forEach((p: PresentPerson) => addLock({ ...p, type: 'LOCK', payload: { nodeId: p.nodeId, userName: p.userName } }));
            } catch (e) { console.error(e); }
        });

        const subErrors = stompClient.subscribe('/user/queue/errors', (message) => {
            try {
                const error = JSON.parse(message.body);
                if (!error.nodeKey || annoncesSeulement) return;
                addLock(error);
                showRefusal(tRef.current('editing', { name: error.payload?.userName || tRef.current('someone') }));
            } catch (e) { console.error(e); }
        });

        return () => {
            subMain.unsubscribe();
            subPresents.unsubscribe();
            subErrors.unsubscribe();
            setLockedNodes([]);
        };
    }, [stompClient, isConnected, courseId, user?.id, annoncesSeulement]);

    // Les verrous dont le propriétaire est parti sans les rendre expirent
    useEffect(() => {
        const timer = setInterval(() => {
            setLockedNodes(prev => prev.some(l => l.until <= Date.now()) ? prev.filter(l => l.until > Date.now()) : prev);
        }, 5000);
        return () => clearInterval(timer);
    }, []);

    // Un élément verrouillé par un autre ne se modifie pas ici
    useEffect(() => {
        if (!editorInstance || annoncesSeulement) return;
        editorInstance.registerPlugin(elementLocksPlugin(() => lockedNodesRef.current, (lock) => showRefusal(tRef.current('editing', { name: lock.userName }))));
        return () => {
            if (!editorInstance.isDestroyed) editorInstance.unregisterPlugin(elementLocksKey);
        };
    }, [editorInstance, annoncesSeulement]);

    // ─── Curseurs ───────────────────────────────────────────────────────────────
    useEffect(() => {
        if (!isConnected || !stompClient || !courseId || annoncesSeulement) return;
        const myColor = COLORS[Math.abs((user?.id || 'a').charCodeAt(0)) % COLORS.length];

        const handleMouseMove = throttle((e: MouseEvent) => {
            const page = document.getElementById('xccm-editor-page');
            if (!page) return;
            const rect = page.getBoundingClientRect();
            const scale = new DOMMatrix(window.getComputedStyle(page).transform).a || 1;
            safePublish({
                destination: `/app/projet/${courseId}/action`,
                body: JSON.stringify({
                    type: 'CURSOR',
                    payload: {
                        authorId: user?.id || sessionId.current,
                        userName: user?.firstName || user?.email?.split('@')[0] || 'Anonyme',
                        x: (e.clientX - rect.left) / scale,
                        y: (e.clientY - rect.top) / scale,
                        color: myColor,
                    },
                }),
            });
        }, 75);

        window.addEventListener('mousemove', handleMouseMove);
        return () => {
            handleMouseMove.cancel();
            window.removeEventListener('mousemove', handleMouseMove);
        };
    }, [stompClient, isConnected, courseId, user, annoncesSeulement]);

    // ─── Verrou de l'élément où l'on écrit ──────────────────────────────────────
    useEffect(() => {
        if (!editorInstance || !stompClient || !isConnected || !courseId || annoncesSeulement) return;
        const myColor = COLORS[Math.abs((user?.id || 'a').charCodeAt(0)) % COLORS.length];

        const publishLock = (type: 'LOCK' | 'UNLOCK', nodeId: string) => safePublish({
            destination: `/app/projet/${courseId}/action`,
            body: JSON.stringify({
                type,
                granuleId: 0,
                payload: {
                    authorId: user?.id || sessionId.current,
                    userName: user?.firstName || user?.email?.split('@')[0] || 'Anonyme',
                    color: myColor,
                    nodeId,
                },
            }),
        });

        const handleSelectionUpdate = throttle((touchedId?: string) => {
            // Le titre d'un chapitre se modifie dans un champ à part, qui ne déplace pas le curseur
            const currentId = touchedId ?? elementAt(editorInstance.state.doc, editorInstance.state.selection.anchor)?.attrs.id ?? null;
            // Un élément pas encore enregistré n'existe que dans cet éditeur : personne d'autre ne peut le modifier
            const nodeId = currentId && elementKey(currentId) ? currentId : null;
            const oldId = lastLockedNodeIdRef.current;
            const changed = nodeId !== oldId;
            if (!changed && Date.now() - lastLockAtRef.current < LOCK_RENEWAL_MS) return;

            if (changed && oldId) publishLock('UNLOCK', oldId);
            const free = nodeId && !findLock(lockedNodesRef.current, nodeId);
            if (free) {
                publishLock('LOCK', nodeId);
                lastLockAtRef.current = Date.now();
            }
            lastLockedNodeIdRef.current = free ? nodeId : null;
        }, 150);

        const onSelection = () => handleSelectionUpdate();
        const onUpdate = ({ transaction }: { transaction: Transaction }) => {
            if (!transaction.docChanged || transaction.getMeta('isRemote')) return;
            const { ids, structural } = touchedElements(transaction);
            handleSelectionUpdate(!structural && ids.size === 1 ? [...ids][0] : undefined);
        };
        editorInstance.on('selectionUpdate', onSelection);
        editorInstance.on('update', onUpdate);
        return () => {
            editorInstance.off('selectionUpdate', onSelection);
            editorInstance.off('update', onUpdate);
            handleSelectionUpdate.cancel();
            if (lastLockedNodeIdRef.current) {
                publishLock('UNLOCK', lastLockedNodeIdRef.current);
                lastLockedNodeIdRef.current = null;
            }
        };
    }, [editorInstance, stompClient, isConnected, courseId, user, annoncesSeulement]);

    const lockStyles = lockedNodes.map(lock => {
        const ids = [`[data-id=${JSON.stringify(lock.nodeId)}]`];
        if (lock.nodeKey) ids.push(`[data-id=${JSON.stringify(lock.nodeKey)}]`);
        const element = `:is(${ids.join(', ')})`;
        return `
      ${element} {
          pointer-events: none !important;
          opacity: 0.55 !important;
          outline: 2px dashed ${lock.color} !important;
          transition: all 0.3s ease;
          position: relative !important;
      }
      ${element}::before {
          content: ${JSON.stringify(`🔒 ${t('editedBy', { name: lock.userName })}`)};
          position: absolute;
          top: -12px;
          right: 20px;
          background: ${lock.color};
          color: white;
          padding: 2px 8px;
          font-size: 10px;
          font-weight: bold;
          border-radius: 4px;
          z-index: 50;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
      }
    `;
    }).join('\n');

    return (
        <>
            <style>{lockStyles}</style>
            {Array.from(remoteCursors.values()).map(cursor => (
                <RemoteCursor
                    key={cursor.authorId}
                    userId={cursor.authorId}
                    userName={cursor.userName}
                    x={cursor.x}
                    y={cursor.y}
                    color={cursor.color}
                />
            ))}
        </>
    );
}
