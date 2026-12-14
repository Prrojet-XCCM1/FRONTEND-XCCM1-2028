'use client';

import { use } from 'react';
import TopicView from '@/components/forum/TopicView';

export default function TopicPage({ params }: { params: Promise<{ topicId: string }> }) {
    const topicId = Number(use(params).topicId);
    return <TopicView key={topicId} topicId={topicId} />;
}
