import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import axiosInstance from '@/lib/axios';
import {
  Trash2,
  Plus,
  Upload,
  FileText,
  Loader2,
  CheckCircle,
  AlertCircle,
  Pencil,
  X,
  Download
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import moment from '@/lib/moment-setup';
import { BlinkingDots } from '@/components/shared/blinking-dots';

// --- Interfaces ---

interface TInductionDocument {
  _id: string;
  employeeId: string;
  documentTitle: string;
  documentUrl: string[];
  createdAt?: string;
  updatedAt?: string;
}

// --- Main Component ---

function InductionTab() {
  const { eid } = useParams(); // employeeId
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { user } = useSelector((state: any) => state.auth);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- State ---
  const [documents, setDocuments] = useState<TInductionDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Create / Edit Dialog
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<TInductionDocument | null>(
    null
  );
  const [documentTitle, setDocumentTitle] = useState('');

  // File Upload
  const [filesToUpload, setFilesToUpload] = useState<File[]>([]);
  const [uploadedDocUrls, setUploadedDocUrls] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Preview Dialog
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // --- Fetch Data ---
  const fetchData = async () => {
    if (!eid) return;
    try {
      const res = await axiosInstance.get(`/induction?limit=all`, {
        params: { employeeId: eid }
      });
      setDocuments(res.data?.data?.result || []);
    } catch (error) {
      console.error('Failed to fetch induction documents:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [eid]);

  // --- Handlers ---
  const handleOpenCreate = () => {
    setEditingDoc(null);
    setDocumentTitle('');
    setUploadedDocUrls([]);
    setFilesToUpload([]);
    setUploadError(null);
    setUploadProgress(0);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (doc: TInductionDocument) => {
    setEditingDoc(doc);
    setDocumentTitle(doc.documentTitle);
    setUploadedDocUrls(doc.documentUrl || []);
    setFilesToUpload([]);
    setUploadError(null);
    setUploadProgress(0);
    setIsDialogOpen(true);
  };

  const handleViewDocument = (url: string) => {
    setPreviewUrl(url);
    setIsPreviewDialogOpen(true);
  };

  // Robust Force Download Mechanism
  const handleForceDownload = async (url: string) => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Network response was not ok');

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;

      let fileName = url.split('/').pop() || 'document_download';
      fileName = fileName.split('?')[0];

      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();

      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error(
        'Blob fetch failed, falling back to direct anchor download',
        error
      );
      const fallbackLink = document.createElement('a');
      fallbackLink.href = url;
      fallbackLink.setAttribute('download', '');
      fallbackLink.setAttribute('target', '_blank');
      document.body.appendChild(fallbackLink);
      fallbackLink.click();
      document.body.removeChild(fallbackLink);
    }
  };

  // Helper to render appropriate viewer inside dialog
  const renderPreviewContent = () => {
    if (!previewUrl) return null;

    const lowerUrl = previewUrl.toLowerCase();
    const isImage = lowerUrl.match(/\.(jpeg|jpg|gif|png|webp)(\?.*)?$/) != null;
    const isPdf = lowerUrl.match(/\.(pdf)(\?.*)?$/) != null;
    const isWord = lowerUrl.match(/\.(docx|doc)(\?.*)?$/) != null;

    if (isImage) {
      return (
        <img
          src={previewUrl}
          alt="Document Preview"
          className="max-h-full max-w-full rounded-md object-contain shadow-sm"
        />
      );
    }

    if (isPdf) {
      return (
        <iframe
          src={`${previewUrl}#toolbar=0&navpanes=0&scrollbar=0`}
          className="h-full w-full rounded-md border-0 shadow-sm"
          title="PDF Preview"
        />
      );
    }

    if (isWord) {
      // Encodes the document's cloud URL into Microsoft's official high-fidelity web viewer iframe format
      const officeViewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(previewUrl)}`;
      return (
        <iframe
          src={officeViewerUrl}
          className="h-full w-full rounded-md border-0 shadow-sm"
          title="Word Document Preview"
        />
      );
    }

    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-gray-200 bg-white p-8 text-center shadow-sm">
        <FileText className="mb-4 h-16 w-16 text-black" />
        <h3 className="text-lg font-medium text-black">
          Preview not available
        </h3>
        <p className="mb-6 mt-2 text-sm text-black">
          This file format cannot be safely previewed in the browser.
        </p>
        <Button
          onClick={() => handleForceDownload(previewUrl)}
          className="bg-medicareLink text-white hover:bg-medicareLink/90"
        >
          <Download className="mr-2 h-4 w-4" /> Download to View
        </Button>
      </div>
    );
  };

  const uploadMultipleFiles = async (files: File[]) => {
    if (!eid) return;

    const oversizedFiles = files.filter((file) => file.size > 20 * 1024 * 1024);
    if (oversizedFiles.length > 0) {
      setUploadError(
        `File(s) exceed 20MB limit: ${oversizedFiles.map((f) => f.name).join(', ')}`
      );
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    const newUrls: string[] = [...uploadedDocUrls];
    const newFiles: File[] = [...filesToUpload];

    try {
      for (let i = 0; i < files.length; i++) {
        const formData = new FormData();
        formData.append('entityId', eid);
        formData.append('file_type', 'employeeDoc');
        formData.append('file', files[i]);

        setUploadProgress(((i + 1) / files.length) * 100);

        const res = await axiosInstance.post('/documents', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        const url = res.data?.data?.fileUrl;
        if (!url) throw new Error(`No file URL returned for ${files[i].name}`);
        newUrls.push(url);
        newFiles.push(files[i]);
      }

      setUploadedDocUrls(newUrls);
      setFilesToUpload(newFiles);
    } catch (err) {
      console.error('Upload failed:', err);
      setUploadError('Failed to upload one or more files. Please try again.');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      uploadMultipleFiles(files);
    }
  };

  /**
   * uploadedDocUrls is the source of truth for what will be saved: when
   * editing, the document's already-saved files come first and this session's
   * uploads follow. filesToUpload only covers that tail, so it is offset by
   * the number of pre-existing URLs.
   */
  const existingUrlCount = Math.max(
    uploadedDocUrls.length - filesToUpload.length,
    0
  );

  const removeUploadedFile = (index: number) => {
    setUploadedDocUrls((prev) => prev.filter((_, i) => i !== index));
    const fileIndex = index - existingUrlCount;
    if (fileIndex >= 0) {
      setFilesToUpload((prev) => prev.filter((_, i) => i !== fileIndex));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalTitle = documentTitle.trim();

    if (!eid || uploadedDocUrls.length === 0 || !finalTitle) {
      setUploadError(
        'Please complete all fields and upload at least one file.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        employeeId: eid,
        documentTitle: finalTitle,
        documentUrl: uploadedDocUrls,
        updatedBy: user?._id
      };

      if (editingDoc) {
        await axiosInstance.patch(`/induction/${editingDoc._id}`, payload);
      } else {
        await axiosInstance.post('/induction', payload);
      }

      setIsDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Failed to save induction document:', error);
      setUploadError('Failed to save document details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (docId: string) => {
    if (!confirm('Are you sure you want to delete this document?')) return;
    try {
      await axiosInstance.delete(`/induction/${docId}`);
      setDocuments((prev) => prev.filter((d) => d._id !== docId));
      fetchData();
    } catch (error) {
      console.error('Delete failed', error);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* 1. Header & Actions */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-2xl font-bold tracking-tight text-black">
          Induction
        </h3>
        <Button
          onClick={handleOpenCreate}
          className="bg-medicareLink text-white shadow-sm hover:bg-medicareLink/90"
        >
          <Plus className="mr-2 h-4 w-4" /> Upload Document
        </Button>
      </div>

      {/* 2. Documents Table */}
      <div className="overflow-hidden">
        {isLoading ? (
          <div className="flex h-40 items-center justify-center">
            <BlinkingDots size="large" color="bg-medicareLink" />
          </div>
        ) : documents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-full bg-gray-50 p-4">
              <FileText className="h-8 w-8 text-black" />
            </div>
            <h3 className="mt-2 text-sm font-semibold text-black">
              No induction documents
            </h3>
            <p className="mt-1 text-sm text-black">
              Upload the employee&apos;s induction documents.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-gray-50">
              <TableRow>
                <TableHead className="w-[45%] font-semibold text-black">
                  Document Title
                </TableHead>
                <TableHead className="w-[15%] font-semibold text-black">
                  Uploaded At
                </TableHead>
                <TableHead className="text-right font-semibold text-black">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.map((doc) => (
                <TableRow key={doc._id} className="hover:bg-gray-50">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50">
                        <FileText className="h-4 w-4 text-blue-600" />
                      </div>
                      <span className="font-medium text-black">
                        {doc.documentTitle}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-black">
                    {doc.createdAt
                      ? moment(doc.createdAt).format('DD MMM, YYYY')
                      : '-'}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      {doc.documentUrl &&
                        doc.documentUrl.length > 0 &&
                        (doc.documentUrl.length === 1 ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleViewDocument(doc.documentUrl[0])
                            }
                            title="View Document"
                            className="text-xs"
                          >
                            Document
                          </Button>
                        ) : (
                          doc.documentUrl.map((url, idx) => (
                            <Button
                              key={idx}
                              variant="outline"
                              size="sm"
                              onClick={() => handleViewDocument(url)}
                              title={`View Document ${idx + 1}`}
                              className="text-xs"
                            >
                              Document {idx + 1}
                            </Button>
                          ))
                        ))}
                      <Button
                        size="icon"
                        onClick={() => handleOpenEdit(doc)}
                        title="Edit"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        onClick={() => handleDelete(doc._id)}
                        title="Delete"
                        variant={'destructive'}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* 3. Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingDoc ? 'Edit Induction Document' : 'Upload Induction Document'}
            </DialogTitle>
            <DialogDescription>
              Enter the document title and attach the corresponding file(s).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-5 py-4">
            <div className="space-y-2">
              <Label htmlFor="induction-title">
                Document Title <span className="text-red-500">*</span>
              </Label>
              <Input
                id="induction-title"
                placeholder="e.g. Induction Checklist"
                value={documentTitle}
                onChange={(e) => setDocumentTitle(e.target.value)}
                className="bg-gray-50"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>
                File Attachment <span className="text-red-500">*</span>
              </Label>

              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileSelect}
                className="hidden"
                multiple
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                disabled={isUploading}
              />

              <div
                onClick={() => !isUploading && fileInputRef.current?.click()}
                className={`relative flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors
                  ${
                    isUploading
                      ? 'cursor-wait border-blue-300 bg-blue-50'
                      : uploadedDocUrls.length > 0
                        ? 'border-emerald-300 bg-emerald-50'
                        : 'border-gray-200 bg-gray-50 hover:border-gray-400 hover:bg-gray-100'
                  }`}
              >
                {isUploading ? (
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                    <p className="text-sm font-medium text-blue-700">
                      Uploading... {Math.round(uploadProgress)}%
                    </p>
                  </div>
                ) : uploadedDocUrls.length > 0 ? (
                  <div className="flex flex-col items-center gap-2">
                    <CheckCircle className="h-8 w-8 text-emerald-500" />
                    <p className="text-sm font-medium text-emerald-700">
                      {uploadedDocUrls.length} file(s) ready
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setUploadedDocUrls([]);
                        setFilesToUpload([]);
                      }}
                      className="mt-1 text-xs font-semibold text-emerald-800 hover:underline"
                    >
                      Remove all files
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="rounded-full bg-white p-2 shadow-sm">
                      <Upload className="h-5 w-5 text-black" />
                    </div>
                    <div className="text-sm text-black">
                      <span className="font-semibold text-medicareLink">
                        Click to upload
                      </span>{' '}
                      multiple files
                    </div>
                    <p className="text-xs text-black">
                      PDF, DOCX, JPG (Max 20MB each)
                    </p>
                  </div>
                )}
              </div>

              {uploadedDocUrls.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-black">
                    Uploaded Files ({uploadedDocUrls.length})
                  </Label>
                  <div className="max-h-40 space-y-1 overflow-y-auto">
                    {uploadedDocUrls.map((url, index) => {
                      const newFile = filesToUpload[index - existingUrlCount];
                      const fileName =
                        newFile?.name ||
                        url.split('/').pop()?.split('?')[0] ||
                        `File ${index + 1}`;
                      return (
                        <div
                          key={`${url}-${index}`}
                          className="flex items-center justify-between rounded-lg bg-gray-50 p-2 text-xs"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <FileText className="h-3 w-3 flex-shrink-0 text-black" />
                            <span className="truncate" title={fileName}>
                              {fileName}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeUploadedFile(index)}
                            className="ml-2 flex-shrink-0 text-black hover:text-red-500"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="w-full text-xs"
                  >
                    <Plus className="mr-1 h-3 w-3" /> Add More Files
                  </Button>
                </div>
              )}

              {uploadError && (
                <p className="flex items-center gap-2 text-sm text-red-600">
                  <AlertCircle className="h-4 w-4" /> {uploadError}
                </p>
              )}
            </div>

            <DialogFooter className="flex gap-2">
              <Button
                type="button"
                className="border border-gray-300 bg-white text-black hover:bg-gray-50"
                onClick={() => setIsDialogOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-medicareLink text-white hover:bg-medicareLink/90"
                disabled={
                  isSubmitting ||
                  isUploading ||
                  uploadedDocUrls.length === 0 ||
                  !documentTitle.trim()
                }
              >
                {isSubmitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  'Save Document'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 4. Preview Document Dialog */}
      <Dialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
        <DialogContent className="flex h-[85vh] max-w-4xl flex-col gap-0 overflow-hidden p-0 sm:rounded-xl">
          <div className="z-10 flex items-center justify-between border-b bg-white px-6 py-4">
            <div>
              <DialogTitle className="text-lg font-semibold text-black">
                Document Preview
              </DialogTitle>
              <DialogDescription className="mt-1 max-w-sm truncate text-xs text-black">
                {previewUrl?.split('/').pop()?.split('?')[0] ||
                  'Unknown Document'}
              </DialogDescription>
            </div>
            <div className="flex items-center gap-3">
              <Button
                onClick={() => previewUrl && handleForceDownload(previewUrl)}
                className="bg-medicareLink text-white shadow-sm hover:bg-medicareLink/90"
                size="sm"
              >
                <Download className="mr-2 h-4 w-4" /> Download
              </Button>
              <Button
                size="sm"
                variant={'outline'}
                onClick={() => setIsPreviewDialogOpen(false)}
              >
                Close
              </Button>
            </div>
          </div>

          <div className="relative flex flex-1 flex-col items-center justify-center overflow-auto bg-gray-100 p-4">
            {renderPreviewContent()}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default InductionTab;
