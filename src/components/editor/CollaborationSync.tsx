'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useCollaboration } from '@/contexts/CollaborationContext';
import { useAuth } from '@/contexts/AuthContext';
import { Editor } from '@tiptap/react';
import RemoteCursor from './RemoteCursor';
import throttle from 'lodash.throttle';
import toast from 'react-hot-toast';
import { Node as PMNode } from '@tiptap/pm/model';
import { TextSelection, Transaction } from '@tiptap/pm/state';
import {
    ElementLock, elementAt, elementKey, elementLocksKey, elementLocksPlugin, findLock, isElement, knownKeys, touchedElements,
} from '@/extensions/elementLocks';

/** Message reçu du serveur (CollaborationMessage.java). */
interface CollabMessage {
    type: string;
    content?: string;
    nodeId?: string;
    nodeKey?: string;
    expiresIn?: number;
    payload?: {
        nodeId?: string; authorId?: string; userName?: string; color?: string; content?: string; x?: number; y?: number;
    };
}

/** Personne déjà là à notre arrivée (PresenceMessage.java). */
interface PresentPerson {
    userId: string;
    userName: string;
    nodeId?: string;
    nodeKey?: string;
    expiresIn?: number;
}

type NodeJson = ReturnType<PMNode['toJSON']>;

const DEFAULT_LOCK_SECONDS = 120;
/** Le verrou est redemandé à ce rythme, seulement si l'enseignant travaille. Sinon il expire. */
const LOCK_RENEWAL_MS = 40_000;

/** Limite du serveur (WebSocketConfig.java), moins l'enveloppe : un message plus grand couperait la connexion. */
const MAX_MESSAGE = 500_000;

/** Désigne le cours entier : une partie ajoutée ou retirée n'a pas d'élément parent. */
const WHOLE_COURSE = 'doc';

/** @param key clé de l'élément, s'il peut avoir un autre identifiant dans cet éditeur */
const nodeWithId = (doc: PMNode, id: string, key = elementKey(id)): { node: PMNode; pos: number } | null => {
    if (id === WHOLE_COURSE) return { node: doc, pos: -1 };
    let exact: { node: PMNode; pos: number } | null = null;
    let sameKey: { node: PMNode; pos: number } | null = null;
    doc.descendants((node, pos) => {
        if (!isElement(node)) return !exact;
        if (node.attrs.id === id) exact = { node, pos };
        else if (!sameKey && key && elementKey(node.attrs.id) === key) sameKey = { node, pos };
        return !exact;
    });
    return exact ?? sameKey;
};

/** Le même élément, où la version reçue de « keep » est remplacée par la nôtre. */
const keepLocal = (json: NodeJson, keep: PMNode): NodeJson =>
    json.attrs?.id === keep.attrs.id || (json.attrs?.id && elementKey(json.attrs.id) === elementKey(keep.attrs.id) && elementKey(keep.attrs.id))
        ? keep.toJSON() : json.content ? { ...json, content: json.content.map((child: NodeJson) => keepLocal(child, keep)) } : json;

const showRefusal = (lock: ElementLock) => {
    toast.error(`${lock.userName} modifie cet élément`, { id: 'element-verrouille' });
};

interface CollaborationSyncProps {
    editorInstance?: Editor | null;
    // Si true, Y.js/Hocuspocus gère la sync de contenu : on désactive LOCK/UNLOCK/BLOCK_UPDATE.
    yjsEnabled?: boolean;
}

export default function CollaborationSync({ editorInstance, yjsEnabled = false }: CollaborationSyncProps) {
    const { stompClient, isConnected, courseId } = useCollaboration();
    const { user } = useAuth();

    // Publie via STOMP seulement si le WebSocket est réellement connecté, pour éviter
    // "There is no underlying STOMP connection" quand le WS est tombé (ex: /ws injoignable).
    const safePublish = (opts: any) => {
        try {
            if (stompClient && (stompClient as any).connected) stompClient.publish(opts);
        } catch { /* WS non connecté : on ignore silencieusement */ }
    };

    const [lockedNodes, setLockedNodes] = useState<ElementLock[]>([]);
    const lockedNodesRef = useRef<ElementLock[]>([]);
    useEffect(() => {
        lockedNodesRef.current = lockedNodes;
    }, [lockedNodes]);
    const [remoteCursors, setRemoteCursors] = useState<Map<string, any>>(new Map());

    const sessionId = useRef(`anon-${Math.random().toString(36).substr(2, 9)}`);
    const lastLockedNodeIdRef = useRef<string | null>(null);
    const lastLockAtRef = useRef(0);

    const editorInstanceRef = useRef<Editor | null | undefined>(null);
    useEffect(() => {
        editorInstanceRef.current = editorInstance;
    }, [editorInstance]);

    // ─── Subscription principale ────────────────────────────────────────────────
    useEffect(() => {
        if (!isConnected || !stompClient || !courseId) return;

        const addLock = (message: CollabMessage) => {
            const lockInfo = message.payload || {};
            const nodeId = lockInfo.nodeId || message.nodeId;
            if (!nodeId) return;
            const lock: ElementLock = {
                nodeId,
                nodeKey: message.nodeKey,
                userName: (lockInfo.userName || '').trim() || 'Un collaborateur',
                color: lockInfo.color || '#A855F7',
                until: Date.now() + (message.expiresIn ?? DEFAULT_LOCK_SECONDS) * 1000,
            };
            // Le nôtre avait expiré
            const mineId = lastLockedNodeIdRef.current;
            if (mineId && (mineId === nodeId || elementKey(mineId) === message.nodeKey)) lastLockedNodeIdRef.current = null;
            setLockedNodes(prev => [...prev.filter(l => l.nodeId !== nodeId && l.nodeKey !== (message.nodeKey ?? '')), lock]);
        };

        // Un élément introuvable a peut-être un autre identifiant ici : on demande les clés, et les messages attendent
        let waiting: CollabMessage[] = [];
        let waitingTimer: ReturnType<typeof setTimeout> | undefined;
        const resume = () => {
            clearTimeout(waitingTimer);
            waitingTimer = undefined;
            const actions = waiting;
            waiting = [];
            actions.forEach(handleAction);
        };
        const receive = (action: CollabMessage) => {
            const doc = editorInstanceRef.current?.state.doc;
            const id = action.payload?.nodeId || action.nodeId;
            const fromMe = action.payload?.authorId === (user?.id || sessionId.current);
            const missing = !fromMe && doc && id && action.nodeKey && !nodeWithId(doc, id, action.nodeKey);
            if (waitingTimer === undefined && !missing) {
                handleAction(action);
                return;
            }
            waiting.push(action);
            if (waitingTimer === undefined) {
                const ids: string[] = [];
                doc!.descendants((node) => { if (isElement(node)) ids.push(node.attrs.id); });
                safePublish({ destination: `/app/projet/${courseId}/cles`, body: JSON.stringify(ids) });
                waitingTimer = setTimeout(resume, 3000); // sans réponse
            }
        };
        const subKeys = stompClient.subscribe('/user/queue/cles', (message) => {
            Object.entries(JSON.parse(message.body) as Record<string, string>).forEach(([id, key]) => knownKeys.set(id, key));
            resume();
        });

        const handleAction = (action: CollabMessage) => {
            try {

                // Ignorer ses propres actions
                const myId = user?.id || sessionId.current;
                const authorId = action.payload?.authorId;
                if (authorId === myId) return;

                const type = action.type;
                const lockInfo = action.payload || {};
                const editor = editorInstanceRef.current;

                if (type === 'BLOCK_UPDATE') {
                    const blockContent = action.content || lockInfo.content;
                    if (blockContent && lockInfo.nodeId && editor) {
                        let blockJson;
                        try { blockJson = JSON.parse(blockContent); } catch { return; }

                        const target = nodeWithId(editor.state.doc, lockInfo.nodeId, action.nodeKey);
                        if (target) {
                            try {
                                // Une mise à jour d'un chapitre contient aussi la notion que nous écrivons : garder la nôtre
                                const mineId = lastLockedNodeIdRef.current;
                                const mine = mineId && mineId !== lockInfo.nodeId ? nodeWithId(target.node, mineId) : null;
                                const newNode = editor.schema.nodeFromJSON(mine ? keepLocal(blockJson, mine.node) : blockJson);
                                if (newNode.eq(target.node)) return;

                                const { doc, selection: { from, to } } = editor.state;
                                const tr = lockInfo.nodeId === WHOLE_COURSE
                                    ? editor.state.tr.replaceWith(0, doc.content.size, newNode.content)
                                    : editor.state.tr.replaceWith(target.pos, target.pos + target.node.nodeSize, newNode);

                                // Sans cela, le curseur sauterait dans l'élément voisin, et la frappe avec lui
                                const holder = elementAt(doc, from);
                                const before = holder && nodeWithId(doc, holder.attrs.id);
                                const after = holder && nodeWithId(tr.doc, holder.attrs.id);
                                if (before && after && from > target.pos && from < target.pos + target.node.nodeSize) {
                                    const place = (pos: number) => tr.doc.resolve(
                                        Math.min(after.pos + pos - before.pos, after.pos + after.node.nodeSize - 1));
                                    tr.setSelection(TextSelection.between(place(from), place(to)));
                                }
                                editor.view.dispatch(tr.setMeta('isRemote', true).setMeta('addToHistory', false));
                            } catch (e) { console.error(e); }
                        }
                    }
                } else if (type === 'LOCK') {
                    addLock(action);
                } else if (type === 'UNLOCK') {
                    const id = lockInfo.nodeId || action.nodeId;
                    setLockedNodes(prev => prev.filter(l => l.nodeId !== id && l.nodeKey !== (action.nodeKey ?? '')));
                    if (action.content && editor) {
                        let jsonContent = action.content;
                        if (typeof action.content === 'string') {
                            try { jsonContent = JSON.parse(action.content); } catch { }
                        }
                        editor.commands.setContent(jsonContent, false);
                        editor.view.dispatch(editor.state.tr.setMeta('isRemote', true));
                    }
                } else if (type === 'CURSOR') {
                    const cursorInfo = action.payload || {};
                    const { authorId: cursorId } = cursorInfo;
                    if (cursorId && cursorInfo.x !== undefined && cursorInfo.y !== undefined) {
                        setRemoteCursors(prev => {
                            const newMap = new Map(prev);
                            newMap.set(cursorId, cursorInfo);
                            return newMap;
                        });
                    }
                }
            } catch (e) { console.error(e); }
        };

        const subMain = stompClient.subscribe(`/topic/projet/${courseId}`, (message) => {
            try { receive(JSON.parse(message.body)); } catch (e) { console.error(e); }
        });

        // Verrous pris avant notre arrivée
        const subPresents = stompClient.subscribe(`/app/projet/${courseId}/presents`, (message) => {
            try {
                JSON.parse(message.body).filter((p: PresentPerson) => p.nodeId)
                    .forEach((p: PresentPerson) => receive({ ...p, type: 'LOCK', payload: { nodeId: p.nodeId, userName: p.userName, authorId: p.userId } }));
            } catch (e) { console.error(e); }
        });

        // Verrou refusé : un collaborateur a été plus rapide
        const subErrors = stompClient.subscribe('/user/queue/errors', (message) => {
            try {
                const error = JSON.parse(message.body);
                if (!error.nodeKey) return;
                addLock(error);
                toast.error(`${error.payload?.userName || 'Un collaborateur'} modifie cet élément`, { id: 'element-verrouille' });
            } catch (e) { console.error(e); }
        });

        return () => {
            clearTimeout(waitingTimer);
            subKeys.unsubscribe();
            subMain.unsubscribe();
            subPresents.unsubscribe();
            subErrors.unsubscribe();
            setLockedNodes([]);
            knownKeys.clear();
        };
    }, [stompClient, isConnected, courseId, user?.id]);

    // ─── Protection des éléments verrouillés ─────────────────────────────────────
    useEffect(() => {
        const timer = setInterval(() => {
            setLockedNodes(prev => prev.some(l => l.until <= Date.now()) ? prev.filter(l => l.until > Date.now()) : prev);
        }, 5000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (!editorInstance || yjsEnabled) return;
        editorInstance.registerPlugin(elementLocksPlugin(() => lockedNodesRef.current, showRefusal));
        return () => {
            if (!editorInstance.isDestroyed) editorInstance.unregisterPlugin(elementLocksKey);
        };
    }, [editorInstance, yjsEnabled]);

    // ─── Souris ─────────────────────────────────────────────────────────────────
    useEffect(() => {
        if (!isConnected || !stompClient || !courseId) return;
        const colors = ['#8B5CF6', '#F59E0B', '#10B981', '#EF4444', '#3B82F6', '#EC4899'];
        const myColor = colors[Math.abs((user?.id || 'a').charCodeAt(0)) % colors.length];

        const handleMouseMove = throttle((e: MouseEvent) => {
            const page = document.getElementById('xccm-editor-page');
            if (!page) return;
            const rect = page.getBoundingClientRect();
            const style = window.getComputedStyle(page);
            const matrix = new DOMMatrix(style.transform);
            const scale = matrix.a || 1;
            const x = (e.clientX - rect.left) / scale;
            const y = (e.clientY - rect.top) / scale;

            try {
                safePublish({
                    destination: `/app/projet/${courseId}/action`,
                    body: JSON.stringify({
                        type: 'CURSOR',
                        payload: {
                            authorId: user?.id || sessionId.current,
                            userName: user?.firstName || user?.email?.split('@')[0] || 'Anonyme',
                            x, y, color: myColor
                        }
                    })
                });
            } catch { }
        }, 75);

        window.addEventListener('mousemove', handleMouseMove);
        return () => {
            handleMouseMove.cancel();
            window.removeEventListener('mousemove', handleMouseMove);
        };
    }, [stompClient, isConnected, courseId, user]);

    // ─── Verrouillage (Selection) ────────────────────────────────────────────────
    useEffect(() => {
        if (!editorInstance || !stompClient || !isConnected || !courseId) return;
        if (yjsEnabled) return; // Y.js gère le contenu -> pas de verrouillage pessimiste
        const colors = ['#8B5CF6', '#F59E0B', '#10B981', '#EF4444', '#3B82F6', '#EC4899'];
        const myColor = colors[Math.abs((user?.id || 'a').charCodeAt(0)) % colors.length];

        const publishLock = (type: 'LOCK' | 'UNLOCK', nodeId: string) => safePublish({
            destination: `/app/projet/${courseId}/action`,
            body: JSON.stringify({
                type,
                granuleId: 0,
                payload: {
                    authorId: user?.id || sessionId.current,
                    userName: user?.firstName || user?.email?.split('@')[0] || 'Anonyme',
                    color: myColor,
                    nodeId
                }
            })
        });

        const handleSelectionUpdate = throttle((touchedId?: string) => {
            // Le titre d'un chapitre se modifie dans un champ à part, qui ne déplace pas le curseur
            const currentNodeId = touchedId ?? elementAt(editorInstance.state.doc, editorInstance.state.selection.anchor)?.attrs.id ?? null;
            const oldId = lastLockedNodeIdRef.current;
            const changed = currentNodeId !== oldId;
            if (!changed && Date.now() - lastLockAtRef.current < LOCK_RENEWAL_MS) return;

            if (changed && oldId) publishLock('UNLOCK', oldId);
            const free = currentNodeId && !findLock(lockedNodesRef.current, currentNodeId);
            if (free) {
                publishLock('LOCK', currentNodeId);
                lastLockAtRef.current = Date.now();
            }
            lastLockedNodeIdRef.current = free ? currentNodeId : null;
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
    }, [editorInstance, stompClient, isConnected, courseId, user]);

    // ─── Mise à jour du contenu et structure ─────────────────────────────────────
    useEffect(() => {
        if (!editorInstance || !stompClient || !isConnected || !courseId) return;
        if (yjsEnabled) return; // Y.js diffuse le contenu -> pas de BLOCK_UPDATE via STOMP

        // Éléments modifiés depuis le dernier envoi : une modification ne doit pas en cacher une autre
        const pending = new Set<string>();

        const flush = throttle(() => {
            const { doc } = editorInstance.state;
            const targets = [...pending].map(id => nodeWithId(doc, id)).filter(t => t !== null);
            pending.clear();
            targets
                // Un élément contenu dans un autre de la liste est déjà envoyé avec lui
                .filter(t => !targets.some(o => o !== t && o.pos < t.pos && o.pos + o.node.nodeSize > t.pos))
                .forEach(({ node }) => {
                    const content = JSON.stringify(node.toJSON());
                    if (content.length > MAX_MESSAGE) {
                        console.warn('Élément trop grand pour être envoyé aux collaborateurs', node.attrs.id);
                        return;
                    }
                    safePublish({
                        destination: `/app/projet/${courseId}/action`,
                        body: JSON.stringify({
                            type: 'BLOCK_UPDATE',
                            granuleId: 0,
                            content,
                            payload: { authorId: user?.id || sessionId.current, nodeId: node.attrs.id ?? WHOLE_COURSE }
                        })
                    });
                });
        }, 300);

        const handleUpdate = ({ transaction }: { transaction: Transaction }) => {
            if (!transaction.docChanged || transaction.getMeta('isRemote')) return;
            const { ids, structural } = touchedElements(transaction);
            // Un élément ajouté ou retiré change son parent, qui est dans la liste ; une partie n'en a pas
            const atRoot = structural && transaction.steps.some((step, i) => {
                const { from, pos } = step as unknown as { from?: number; pos?: number };
                return !elementAt(transaction.docs[i], from ?? pos ?? 0);
            });
            if (atRoot) pending.add(WHOLE_COURSE);
            ids.forEach(id => pending.add(id));
            flush();
        };
        editorInstance.on('update', handleUpdate);

        return () => {
            flush.flush();
            editorInstance.off('update', handleUpdate);
        };
    }, [editorInstance, stompClient, isConnected, courseId, user]);

    const lockStyles = lockedNodes.map(lock => {
        const ids = [`[data-id=${JSON.stringify(lock.nodeId)}]`];
        knownKeys.forEach((key, id) => {
            if (key === lock.nodeKey) ids.push(`[data-id=${JSON.stringify(id)}]`);
        });
        if (lock.nodeKey) ids.push(`[data-id=${JSON.stringify(lock.nodeKey)}]`, `[data-id^=${JSON.stringify(lock.nodeKey + '@')}]`);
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
          content: ${JSON.stringify(`🔒 Edité par ${lock.userName}`)};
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
