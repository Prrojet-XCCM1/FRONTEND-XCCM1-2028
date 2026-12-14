'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { useTranslations } from 'next-intl';
import { toast } from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { OpenAPI } from '@/lib/core/OpenAPI';
import { AppNotification, NotificationService } from '@/lib/services/NotificationService';

interface Notifications {
    unread: number;
    /** La dernière arrivée depuis l'ouverture de la page. */
    latest: AppNotification | null;
    /** À appeler après avoir marqué des notifications comme lues. */
    refresh: () => void;
}

const NotificationsContext = createContext<Notifications>({ unread: 0, latest: null, refresh: () => { } });

export const useNotifications = () => useContext(NotificationsContext);

export function useNotificationText() {
    const t = useTranslations('notifications');
    return useCallback(
        (n: AppNotification) => t(`types.${n.type}`, { actor: n.actorName || t('someone'), title: n.title }),
        [t],
    );
}

/** Une seule connexion pour toute la page, partagée par le menu et la liste. */
export function NotificationsProvider({ children }: { children: ReactNode }) {
    const { token } = useAuth();
    const texte = useNotificationText();
    const [unread, setUnread] = useState(0);
    const [latest, setLatest] = useState<AppNotification | null>(null);

    const refresh = useCallback(() => {
        if (!token) return;
        NotificationService.countUnread().then(r => setUnread(r.data ?? 0))
            .catch(error => console.warn('Notifications indisponibles :', error));
    }, [token]);

    useEffect(() => {
        if (!token) return;
        refresh();
        const client = new Client({
            webSocketFactory: () => new SockJS(`${OpenAPI.BASE.replace(/\/$/, '')}/ws`),
            connectHeaders: { Authorization: `Bearer ${token}` },
            reconnectDelay: 30000,
        });
        client.onConnect = () => {
            refresh(); // ce qui est arrivé pendant une coupure
            client.subscribe('/user/queue/notifications', message => {
                const n: AppNotification = JSON.parse(message.body);
                setLatest(n);
                refresh();
                if (!window.location.pathname.endsWith(`/forum/topics/${n.targetId}`)) {
                    toast(texte(n), { icon: '🔔', id: n.id });
                }
            });
        };
        client.activate();
        window.addEventListener('focus', refresh);
        return () => {
            client.deactivate();
            window.removeEventListener('focus', refresh);
        };
    }, [token, refresh, texte]);

    const valeur = useMemo(() => ({ unread: token ? unread : 0, latest, refresh }), [token, unread, latest, refresh]);
    return <NotificationsContext.Provider value={valeur}>{children}</NotificationsContext.Provider>;
}
