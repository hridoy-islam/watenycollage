/**
 * Download button for the job applicant's application form.
 *
 * The document is Medicare Link's own application form (the one the recruitment
 * pages print). The job applied for lives on the application-job record
 * rather than on the applicant, hence the second prop.
 */
import React from 'react';
import { PDFDownloadLink } from '@react-pdf/renderer';
import { File } from 'lucide-react';

import { Button } from '@/components/ui/button';
import ApplicationPDFDocument from '@/pages/application/components/PDFDocumentCareer';

interface JobApplicationPdfButtonProps {
  /** The applicant / employee record the form is built from. */
  application: any;
  /** The application-job record; only its `jobId.jobTitle` is printed. */
  applicationJob?: any;
  className?: string;
}

const JobApplicationPdfButton: React.FC<JobApplicationPdfButtonProps> = ({
  application,
  applicationJob,
  className
}) => {
  if (!application) return null;

  const fileName = `${application?.firstName || 'Applicant'}_${
    application?.lastName || ''
  }_Application.pdf`;

  return (
    <PDFDownloadLink
      document={
        <ApplicationPDFDocument
          formData={application}
          applicationJob={applicationJob || []}
        />
      }
      fileName={fileName}
      className={className}
    >
      {({ loading }) => (
        <Button
          size="sm"
          disabled={loading}
          className="flex flex-row items-center gap-2 rounded-md bg-black px-4 py-2 text-sm text-white hover:bg-black/90"
        >
          <File className="w-4" />
          {loading ? 'Preparing...' : 'PDF'}
        </Button>
      )}
    </PDFDownloadLink>
  );
};

export default JobApplicationPdfButton;
