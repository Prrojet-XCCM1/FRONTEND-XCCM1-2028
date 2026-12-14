'use client';

import { use } from 'react';
import ForumView from '@/components/forum/ForumView';

export default function ForumPage({ params }: { params: Promise<{ classId: string }> }) {
    return <ForumView classId={Number(use(params).classId)} />;
}
