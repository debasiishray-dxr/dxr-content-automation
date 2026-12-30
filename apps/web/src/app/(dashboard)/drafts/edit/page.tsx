'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ContentComposer } from '@/components/content/content-composer';
import { Alert } from '@/components/ui/alert';

function EditDraftContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id');

  if (!id) {
    return (
      <div className="space-y-4">
        <Alert tone="danger">Missing draft ID parameter.</Alert>
        <Link href="/drafts" className="text-xs font-medium text-[var(--accent)] hover:underline">
          ← Back to Content Drafts
        </Link>
      </div>
    );
  }

  return <ContentComposer postId={id} />;
}

export default function EditDraftQueryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24 text-sm text-[var(--text-muted)]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[var(--accent)]" aria-hidden="true" />
          Loading Content Creation Studio…
        </div>
      }
    >
      <EditDraftContent />
    </Suspense>
  );
}
