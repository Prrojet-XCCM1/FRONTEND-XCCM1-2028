import { ApiError } from '../core/ApiError';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
import type { ApiData } from './ForumService';

/** Usage d'une image : le serveur la range dans le dossier correspondant. */
export type UsageImage = 'cours' | 'classe' | 'profil';

export interface ImageDeposee {
    url: string;
    type: string;
    taille: number;
}

/** Les formats que le serveur accepte pour une couverture ou une photo ; il vérifie lui-même le contenu du fichier. */
export const TYPES_IMAGE = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'] as const;
export const TAILLE_MAX_IMAGE = 5 * 1024 * 1024;

/**
 * Images rangées par le backend dans son stockage de fichiers (disque ou S3). Les documents n'en gardent que
 * l'adresse, « /fichiers/... », que la page affiche telle quelle.
 */
export class FichiersService {
    /** Vérification avant l'envoi, pour répondre tout de suite. */
    public static validerImage(file: File): { valid: boolean; error?: string } {
        if (!(TYPES_IMAGE as readonly string[]).includes(file.type)) {
            return { valid: false, error: 'Format non accepté : JPEG, PNG, WebP, GIF ou AVIF' };
        }
        if (file.size > TAILLE_MAX_IMAGE) {
            return { valid: false, error: "L'image est trop grosse : 5 Mo au plus" };
        }
        return { valid: true };
    }

    /** @returns l'adresse de l'image, à mettre dans le champ voulu (photoUrl, imageUrl…) */
    public static async deposer(file: File, usage: UsageImage): Promise<string> {
        try {
            const reponse = await (__request(OpenAPI, {
                method: 'POST',
                url: '/api/v1/fichiers',
                formData: { fichier: file, usage },
                mediaType: 'multipart/form-data',
            }) as Promise<ApiData<ImageDeposee>>);
            if (!reponse?.data?.url) {
                throw new Error("L'image n'a pas été enregistrée");
            }
            return reponse.data.url;
        } catch (e) {
            throw new Error(FichiersService.message(e));
        }
    }

    /**
     * L'image elle-même, en « data:... », pour un formulaire envoyé avant d'avoir un compte (l'inscription) : le
     * serveur la range et n'en garde que l'adresse.
     */
    public static lireEnDonnees(file: File): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(new Error("L'image n'a pas pu être lue"));
            reader.readAsDataURL(file);
        });
    }

    private static message(e: unknown): string {
        if (e instanceof ApiError) {
            if (e.status === 413) {
                return "L'image est trop grosse : 5 Mo au plus";
            }
            return e.body?.message || "L'image n'a pas été enregistrée";
        }
        return e instanceof Error ? e.message : "L'image n'a pas été enregistrée";
    }
}
