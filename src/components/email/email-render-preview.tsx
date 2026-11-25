import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';

import axiosInstance from '@/lib/axios';
import { EmailLetter } from './email-letter';

interface EmailRenderPreviewProps {
  subject: string;
  body: string;
  /** The recipient - the applicant or student the email goes to. */
  userId?: string;
  /** The application the email is about, as sent with the email. */
  applicantId?: string;
  emailType: 'offerletter' | 'normal';
}

/**
 * The email being composed, filled in for this recipient by the API exactly as
 * it will be sent - their details, the course, the signatures. Re-rendered a
 * moment after typing stops; nothing is saved or sent.
 */
export function EmailRenderPreview({
  subject,
  body,
  userId,
  applicantId,
  emailType
}: EmailRenderPreviewProps) {
  const [rendered, setRendered] = useState<{ subject: string; body: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId || (!subject && !body)) {
      setRendered(null);
      setError('');
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await axiosInstance.post('/email/preview', {
          subject,
          body,
          userId,
          emailType,
          ...(applicantId && { applicantId })
        });
        if (!cancelled) {
          setRendered(res.data?.data || null);
          setError('');
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.response?.data?.message || 'Could not render the preview.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [subject, body, userId, applicantId, emailType]);

  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-md border border-gray-200 bg-gray-100">
      <div className="flex items-center justify-between gap-2 border-b border-gray-200 bg-white px-4 py-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-black">
            {emailType === 'offerletter' ? 'Offer letter preview' : 'Email preview'}
          </p>
          <p className="truncate text-xs text-gray-600">
            {rendered?.subject || subject || 'No subject'}
          </p>
        </div>
        {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-gray-500" />}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {error ? (
          <div className="flex h-full items-center justify-center gap-2 text-center text-xs text-red-600">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        ) : rendered ? (
          <EmailLetter body={rendered.body} />
        ) : (
          <div className="flex h-full items-center justify-center text-center text-xs text-gray-600">
            {loading
              ? 'Rendering preview...'
              : 'Pick a template or start writing to see the letter as this recipient will get it.'}
          </div>
        )}
      </div>
    </div>
  );
}
