'use client';

import { useParams } from 'next/navigation';
import { ContentComposer } from '@/components/content/content-composer';

export default function EditDraftPage() {
  const params = useParams<{ id: string }>();
  return <ContentComposer postId={params.id} />;
}
