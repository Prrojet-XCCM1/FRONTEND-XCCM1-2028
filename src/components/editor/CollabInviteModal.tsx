/**
 * CollabInviteModal - Collaborative session invite modal
 *
 * Allows the course author to invite collaborators via a shareable link.
 * Designed to integrate with future WebSocket-based real-time editing.
 *
 * @author ALD
 * @date April 2026
 */

'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
    FaTimes,
    FaLink,
    FaCopy,
    FaCheck,
    FaUsers,
    FaUserPlus,
    FaSync,
    FaTrash,
    FaEnvelope,
    FaPaperPlane,
} from 'react-icons/fa';
import { MdGroup } from 'react-icons/md';
import { CollabCollaborator } from '@/hooks/useCollabSession';
import { useCollaboration } from '@/contexts/CollaborationContext';
import { CourseInvitationControllerService } from '@/lib/services/CourseInvitationControllerService';
import { EnrollmentControllerService } from '@/lib/services/EnrollmentControllerService';
import type { User } from '@/lib/models/User';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';

interface CollabInviteModalProps {
    isOpen: boolean;
    onClose: () => void;
    courseId: number | null;
    courseTitle: string;
    sessionId: string | null;
    shareUrl: string | null;
    collaborators: CollabCollaborator[];
    onGenerateSession: () => string;
    onResetSession: () => void;
    canInvite: boolean;
}

const CollabInviteModal: React.FC<CollabInviteModalProps> = ({
    isOpen,
    onClose,
    courseId,
    courseTitle,
    sessionId,
    shareUrl,
    collaborators,
    onGenerateSession,
    onResetSession,
    canInvite,
}) => {
    const t = useTranslations('editor.collabInvite');
    const [copied, setCopied] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [inviteEmail, setInviteEmail] = useState('');
    const [isInviting, setIsInviting] = useState(false);

    const linkInputRef = useRef<HTMLInputElement>(null);
    const { isConnected, collaborators: stompCollaborators } = useCollaboration();
    const onlineCollaborators = stompCollaborators.filter((collab) => collab.status === 'ONLINE');

    const normalizeSearchValue = (value: string) => value.trim().toLowerCase();

    const buildTeacherDisplayName = (teacher?: User) => {
        const fullName = `${teacher?.firstName || ''} ${teacher?.lastName || ''}`.trim();
        return fullName || teacher?.email || t('thisTeacher');
    };

    const findTeacherMatch = (teachers: User[], rawQuery: string) => {
        const query = normalizeSearchValue(rawQuery);
        const exactTeacherMatches = teachers.filter((teacher) => {
            const email = normalizeSearchValue(teacher.email || '');
            const firstName = normalizeSearchValue(teacher.firstName || '');
            const lastName = normalizeSearchValue(teacher.lastName || '');
            const fullName = normalizeSearchValue(`${teacher.firstName || ''} ${teacher.lastName || ''}`);
            return email === query || firstName === query || lastName === query || fullName === query;
        });

        return exactTeacherMatches[0] || teachers[0];
    };

    const handleInviteEmail = async () => {
        if (!canInvite) {
            toast.error(t('onlyAuthorInvite'));
            return;
        }

        const query = inviteEmail.trim();
        if (!query) return;
        setIsInviting(true);
        try {
            if (!courseId) {
                toast.error(t('saveFirst'));
                return;
            }

            const usersResponse = await CourseInvitationControllerService.searchUsers1(query);
            const matchedTeachers = (usersResponse.data || []).filter((candidate) =>
                candidate.email && (candidate.role === 'teacher' || candidate.role === undefined)
            );
            const foundTeacher = findTeacherMatch(matchedTeachers, query);

            if (!foundTeacher?.email) {
                toast.error(t('noTeacherFound'));
                return;
            }

            await EnrollmentControllerService.inviteUser({
                email: foundTeacher.email,
                courseId,
            });

            toast.success(t('invitationSent', { name: buildTeacherDisplayName(foundTeacher) }));
            setInviteEmail('');
        } catch (error: any) {
            console.error('Erreur invitation:', error);
            const errorMsg = error.body?.message || error.message || t('invitationError');
            toast.error(errorMsg);
        } finally {
            setIsInviting(false);
        }
    };

    // Auto-generate session when modal opens if none exists
    useEffect(() => {
        if (isOpen && !sessionId) {
            setIsGenerating(true);
            setTimeout(() => {
                onGenerateSession();
                setIsGenerating(false);
            }, 300);
        }
    }, [isOpen, sessionId, onGenerateSession]);

    // Reset copy state when modal closes
    useEffect(() => {
        if (!isOpen) {
            setCopied(false);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleCopyLink = async () => {
        if (!canInvite) {
            toast.error(t('onlyAuthorShare'));
            return;
        }

        const urlToCopy = shareUrl || '';
        try {
            await navigator.clipboard.writeText(urlToCopy);
            setCopied(true);
            // Reset after 2 seconds
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Fallback: select the text in the input
            linkInputRef.current?.select();
            document.execCommand('copy');
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const handleRegenerateLink = () => {
        if (!canInvite) {
            toast.error(t('onlyAuthorRegenerate'));
            return;
        }

        setIsGenerating(true);
        setCopied(false);
        setTimeout(() => {
            onGenerateSession();
            setIsGenerating(false);
        }, 200);
    };

    const handleRevokeLink = () => {
        if (!canInvite) {
            toast.error(t('onlyAuthorRevoke'));
            return;
        }

        if (confirm(t('revokeConfirm'))) {
            onResetSession();
            setCopied(false);
        }
    };

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
                onClick={(e) => {
                    if (e.target === e.currentTarget) onClose();
                }}
            >
                {/* Modal Container */}
                <div className="relative w-full max-w-lg bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 overflow-hidden animate-in fade-in zoom-in duration-200">

                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 bg-gradient-to-r from-purple-600 to-indigo-600">
                        <div className="flex items-center gap-3 text-white">
                            <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm">
                                <MdGroup className="text-xl" />
                            </div>
                            <div>
                                <h2 className="text-base font-semibold">{t('title')}</h2>
                                <p className="text-xs text-white/75 truncate max-w-xs">
                                    {courseTitle || t('newCourse')}
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                            title={t('close')}
                        >
                            <FaTimes />
                        </button>
                    </div>

                    {/* Body */}
                    <div className="px-6 py-5 space-y-5">

                        {/* Session Status */}
                        <div className="flex items-center gap-2">
                            <div className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
                            <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                                {isConnected
                                    ? t('live')
                                    : t('offline')}
                            </span>
                        </div>

                        {/* Share Link Section */}
                        <div className="space-y-2">
                            <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                <FaLink className="inline mr-1.5 text-purple-500" />
                                {t('inviteLink')}
                            </label>

                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <input
                                        ref={linkInputRef}
                                        type="text"
                                        readOnly
                                        value={!canInvite ? t('linkAuthorOnly') : (isGenerating ? t('generating') : (shareUrl || t('noLink')))}
                                        className="w-full text-sm py-2.5 px-3 pr-10 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 font-mono truncate focus:outline-none focus:ring-2 focus:ring-purple-500/50 cursor-default"
                                        onClick={() => linkInputRef.current?.select()}
                                        title={shareUrl || ''}
                                    />
                                    {isGenerating && (
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                            <FaSync className="text-purple-400 animate-spin text-xs" />
                                        </div>
                                    )}
                                </div>

                                {/* Copy Button */}
                                <button
                                    onClick={handleCopyLink}
                                    disabled={!canInvite || !shareUrl || isGenerating}
                                    className={`flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${copied
                                        ? 'bg-green-500 text-white'
                                        : 'bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-40 disabled:cursor-not-allowed'
                                        }`}
                                    title={t('copyLink')}
                                >
                                    {copied ? (
                                        <>
                                            <FaCheck className="text-xs" />
                                            <span>{t('copied')}</span>
                                        </>
                                    ) : (
                                        <>
                                            <FaCopy className="text-xs" />
                                            <span>{t('copy')}</span>
                                        </>
                                    )}
                                </button>
                            </div>

                            {/* Instructions */}
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                {canInvite
                                    ? t('shareHint')
                                    : t('linkAuthorOnlyHint')}
                            </p>
                        </div>

                        {/* Link Actions */}
                        <div className="flex gap-2 pt-0.5">
                            <button
                                onClick={handleRegenerateLink}
                                disabled={!canInvite || isGenerating}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-gray-600 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 border border-gray-200 dark:border-gray-600 transition-colors disabled:opacity-40"
                                title={t('generateNew')}
                            >
                                <FaSync className={`text-xs ${isGenerating ? 'animate-spin' : ''}`} />
                                {t('newLink')}
                            </button>

                            {sessionId && (
                                <button
                                    onClick={handleRevokeLink}
                                    disabled={!canInvite}
                                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 border border-red-200 dark:border-red-800 border-opacity-60 transition-colors"
                                    title={t('revokeCurrent')}
                                >
                                    <FaTrash className="text-xs" />
                                    {t('revoke')}
                                </button>
                            )}
                        </div>

                        {/* Divider */}
                        <div className="border-t border-gray-100 dark:border-gray-700" />

                        {/* Invite by Email Section */}
                        <div className="space-y-3">
                            {!canInvite && (
                                <p className="text-xs text-amber-600 dark:text-amber-400">
                                    {t('onlyAuthorInviteNow')}
                                </p>
                            )}
                            <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                <FaUserPlus className="inline mr-1.5 text-blue-500" />
                                {t('inviteCoEditor')}
                            </label>

                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <input
                                        type="text"
                                        placeholder={t('invitePlaceholder')}
                                        className="w-full text-sm py-2.5 px-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                                        value={inviteEmail}
                                        onChange={(e) => setInviteEmail(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') handleInviteEmail();
                                        }}
                                        disabled={!canInvite || isInviting}
                                    />
                                </div>
                                <button
                                    onClick={handleInviteEmail}
                                    disabled={!canInvite || inviteEmail.trim().length < 2 || isInviting}
                                    className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${!canInvite || inviteEmail.trim().length < 2 || isInviting
                                        ? 'bg-blue-400/50 dark:bg-blue-900/50 text-white cursor-not-allowed'
                                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                                        }`}
                                    title={t('sendInviteTitle')}
                                >
                                    {isInviting ? <FaSync className="animate-spin text-xs" /> : <FaPaperPlane className="text-xs" />}
                                    <span className="hidden sm:inline">{t('invite')}</span>
                                </button>
                            </div>
                        </div>

                        {/* Divider */}
                        <div className="border-t border-gray-100 dark:border-gray-700" />

                        {/* Collaborators Section */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    <FaUsers className="inline mr-1.5 text-indigo-500" />
                                    {t('activeCollaborators')}
                                    {onlineCollaborators.length > 0 && (
                                        <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs">
                                            {onlineCollaborators.length}
                                        </span>
                                    )}
                                </label>
                            </div>

                            {onlineCollaborators.length === 0 ? (
                                <div className="text-center py-6 px-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-dashed border-gray-200 dark:border-gray-600">
                                    <FaUserPlus className="text-2xl text-gray-300 dark:text-gray-600 mx-auto mb-2" />
                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                        {t('nobodyYet')}
                                    </p>
                                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                                        {t('shareAbove')}
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-2 max-h-40 overflow-y-auto">
                                    {onlineCollaborators.map((collab, idx) => (
                                        <div
                                            key={collab.id || idx}
                                            className="flex items-center gap-3 p-2.5 rounded-lg bg-gray-50 dark:bg-gray-800"
                                        >
                                            <div
                                                className="w-8 h-8 rounded-full flex items-center justify-center text-purple-700 bg-purple-100 dark:bg-purple-900 dark:text-purple-300 text-xs font-bold flex-shrink-0"
                                            >
                                                {collab.firstName?.charAt(0)?.toUpperCase() || collab.email?.charAt(0)?.toUpperCase()}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">
                                                    {collab.firstName || ''} {collab.lastName || ''}{collab.isSelf ? t('you') : ''}
                                                </p>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                                    {collab.email}
                                                </p>
                                            </div>
                                            <div className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0 animate-pulse" title={t('liveDot')} />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="px-6 py-4 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-700 flex justify-end">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                        >
                            {t('close')}
                        </button>
                    </div>
                </div>
            </div>
        </>
    );
};

export default CollabInviteModal;
