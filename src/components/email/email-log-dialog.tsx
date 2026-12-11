import { useEffect, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';

import axiosInstance from '@/lib/axios';
import moment from '@/lib/moment-setup';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { downloadEmailPDF } from '@/pages/template/components/pdf-generator';
import { EmailLetter } from './email-letter';

const STATUS_STYLES: Record<string, string> = {
  sent: 'bg-green-100 text-green-800',
  pending: 'bg-yellow-100 text-yellow-800',
  failed: 'bg-red-100 text-red-800'
};

interface EmailLogDialogProps {
  log: any | null;
  /** The address the email went to. */
  to?: string;
  onClose: () => void;
}

/** One email from the log, shown as the letter the recipient was sent. */
export function EmailLogDialog({ log, to, onClose }: EmailLogDialogProps) {
  const { toast } = useToast();
  const [downloading, setDownloading] = useState(false);
  const [html, setHtml] = useState<string | null>(null);
  const [htmlState, setHtmlState] = useState<'idle' | 'loading' | 'failed'>('idle');

  const automated = log?.source === 'automated';

  // An automated mail is kept as the HTML that went out; lists leave it out,
  // so it is read with the single email
  useEffect(() => {
    setHtml(null);
    if (!log?._id || log.source !== 'automated') {
      setHtmlState('idle');
      return;
    }
    let cancelled = false;
    setHtmlState('loading');
    axiosInstance
      .get(`/email/${log._id}`)
      .then((res) => {
        if (cancelled) return;
        setHtml(res.data?.data?.html || null);
        setHtmlState('idle');
      })
      .catch(() => !cancelled && setHtmlState('failed'));
    return () => {
      cancelled = true;
    };
  }, [log?._id, log?.source]);

  const handleDownload = async () => {
    if (!log) return;
    setDownloading(true);
    try {
      await downloadEmailPDF(log.subject, log.body);
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to download PDF. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={!!log} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[92vh] max-w-5xl flex-col">
        <DialogHeader>
          <DialogTitle>Email Details</DialogTitle>
        </DialogHeader>
        {log && (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto text-sm">
            <div className="grid grid-cols-[100px_1fr] gap-2 border-b pb-4">
              <span className="font-semibold text-black">From:</span>
              <span>{log.senderEmail || log.emailConfigId?.email || '—'}</span>

              <span className="font-semibold text-black">To:</span>
              <span>{log.recipientEmail || to || '—'}</span>

              <span className="font-semibold text-black">Type:</span>
              <span>
                {automated
                  ? `Automated${log.template ? ` (${log.template})` : ''}`
                  : 'Manual'}
              </span>

              <span className="font-semibold text-black">Status:</span>
              <span>
                <Badge className={STATUS_STYLES[log.status] || 'bg-gray-100 text-black'}>
                  {log.status}
                </Badge>
              </span>

              <span className="font-semibold text-black">Date:</span>
              <span>
                {moment(log.createdAt).tz('Europe/London').format('MMM D, YYYY, h:mm A')}
              </span>

              <span className="font-semibold text-black">Subject:</span>
              <span className="font-medium">{log.subject}</span>

              {log.offerType && (
                <>
                  <span className="font-semibold text-black">Offer Type:</span>
                  <span className="capitalize">{log.offerType}</span>
                </>
              )}
            </div>
            <div className="rounded-md border border-gray-200 bg-gray-100 p-4">
              {!automated ? (
                <EmailLetter body={log.body} />
              ) : html ? (
                // Sandboxed with no permissions: the stored HTML is shown,
                // never run, and cannot reach this page
                <iframe
                  title="Email as sent"
                  srcDoc={html}
                  sandbox=""
                  className="h-[60vh] w-full rounded border-0 bg-white"
                />
              ) : htmlState === 'loading' ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-gray-500" />
                </div>
              ) : (
                // Older automated logs, or the HTML could not be read
                <div className="whitespace-pre-wrap bg-white p-6 text-black">{log.body}</div>
              )}
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          {!automated && (
            <Button
              size="sm"
              onClick={handleDownload}
              disabled={downloading}
              className="bg-medicareLink text-white hover:bg-medicareLink/90"
            >
              {downloading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Download PDF
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
