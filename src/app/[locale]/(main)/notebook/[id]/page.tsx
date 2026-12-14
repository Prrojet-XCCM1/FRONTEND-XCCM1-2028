'use client';

import { use } from 'react';
import NotebookView from '@/components/notebook/NotebookView';

export default function NotebookPage({ params }: { params: Promise<{ id: string }> }) {
    return <NotebookView id={use(params).id} />;
}
