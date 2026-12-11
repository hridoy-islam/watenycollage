import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import axiosInstance from '@/lib/axios';
import ReactSelect from 'react-select';
import {
  Trash2,
  Plus,
  Upload,
  FileText,
  Loader2,
  CheckCircle,
  AlertCircle,
  Pencil,
  Camera,
  X,
  RefreshCw,
  Check,
  Download,
  Settings
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import moment from '@/lib/moment-setup';
import { BlinkingDots } from '@/components/shared/blinking-dots';

// --- CONSTANTS ---
export const REQUIRED_DOCUMENTS_LIST = [
  'Immigration Status',
  'DBS Certificate',
  'Passport',
  'Right to Work',
  'Proof of Address',
  'Application Form',
  'Curriculum Vitae',
  'Contract of Employment',
  'Confidentiality Agreement',
  'Interview Invitation Letter',
  'Interview Notes / Literacy and Numeracy Assessment',
  'Appointment Letter',
  'Job Description',
  'Induction',
  'GDPR declaration form',
  'Health Declaration / Post employment Medical Questionnaire',
  'Identification Document',
  'DBS Reference',
  'Reference',
  'National Insurance',
  'Bank Account Details',
  'P46 / P45',
  'Ni number/Driving licence'
];

const OPTIONAL_DOCUMENTS_LIST = [
  'Medication Administration Policy – Statement of Understanding',
  'Other Certificates (Training)',
  'Performance Review',
  'Probationary / Investigation Meeting',
  'Work availability',
  'Holiday Leave Form',
  'Pictures',
  'Car Insurance',
  'Device Details',
  'Medical Report for Absent',
  'Incident Report'
];

export const MIN_REFERENCE_COUNT = 2;

// --- Interfaces ---
interface TEmployeeDocument {
  _id: string;
  employeeId: string;
  documentTitle: string;
  documentUrl: string[];
  note?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface TComplianceStatus {
  missingDocuments: string[];
  status: string;
}

interface SelectOption {
  label: string;
  value: string;
}

export default function EmployeeDocumentTab() {
  const { eid } = useParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Camera Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // --- State ---
  const [documents, setDocuments] = useState<TEmployeeDocument[]>([]);
  const [complianceStatus, setComplianceStatus] =
    useState<TComplianceStatus | null>(null);
  const [userData, setUserData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Upload/Edit Dialog State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<TEmployeeDocument | null>(null);

  // Preview Dialog State
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Form State
  const [selectedOption, setSelectedOption] = useState<SelectOption | null>(
    null
  );
  const [customDocTitle, setCustomDocTitle] = useState('');
  const [note, setNote] = useState('');

  // File Upload State - Multiple files
  const [filesToUpload, setFilesToUpload] = useState<File[]>([]);
  const [uploadedDocUrls, setUploadedDocUrls] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Camera State
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  /**
   * Refs, not state: the dialog cleanup effect only re-runs when the dialog
   * opens or closes, so anything it reads from a closure is stale by the time
   * it has to release the camera or revoke a preview URL.
   */
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const capturedPreviewRef = useRef<string | null>(null);

  // Image Preview State (Captured but not yet accepted)
  const [capturedImageFile, setCapturedImageFile] = useState<File | null>(null);
  const [capturedImagePreview, setCapturedImagePreview] = useState<
    string | null
  >(null);

  // Document Settings Dialog State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [documentSettings, setDocumentSettings] = useState<any[]>([]);
  const [isLoadingSettings, setIsLoadingSettings] = useState(false);
  /** Kept so a toggle does not have to re-fetch the record to find its id. */
  const [settingId, setSettingId] = useState<string | null>(null);
  /**
   * False until an admin has saved these settings at least once. Every
   * document starts optional, so until someone has been through them the
   * compliance figures reflect nobody's decision - the dialog says so.
   */
  const [isSettingConfigured, setIsSettingConfigured] = useState(true);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  /** The one-off "set your requirements" dialog, shown before anything is configured. */
  const [isInstructionOpen, setIsInstructionOpen] = useState(false);
  const hasOfferedInstruction = useRef(false);
  const [isActionDialogOpen, setIsActionDialogOpen] = useState(false);

  // --- Data Fetching ---
  const fetchData = async () => {
    if (!eid) return;
    try {
      setIsLoading(true);
      const [docsRes, statusRes, userRes] = await Promise.all([
        axiosInstance.get(`/employee-documents?limit=all`, {
          params: { employeeId: eid }
        }),
        axiosInstance.get(`/employee-documents/status/${eid}`),
        axiosInstance.get(`/users/${eid}`)
      ]);

      setDocuments(docsRes.data?.data?.result || []);
      setComplianceStatus(statusRes.data?.data || null);
      setUserData(userRes.data?.data || null);
    } catch (error) {
      console.error('Failed to fetch data', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Loaded up front, not just when the dialog opens: the instruction has to
    // be offered before the admin knows there is anything to set up.
    fetchDocumentSettings();
  }, [eid]);

  /*
   * Offer the instruction once per visit, and only while nothing has been
   * configured. Saving the settings flips the flag, so it does not come back.
   */
  useEffect(() => {
    if (isLoadingSettings || isSettingConfigured) return;
    if (hasOfferedInstruction.current) return;

    hasOfferedInstruction.current = true;
    setIsInstructionOpen(true);
  }, [isLoadingSettings, isSettingConfigured]);

  /**
   * Documents start optional - an admin opts them in. The fallbacks below
   * match that, so a failed fetch cannot quietly mark twenty-two documents
   * mandatory.
   */
  const defaultSettings = () =>
    REQUIRED_DOCUMENTS_LIST.map((name) => ({ name, isRequired: false }));

  const fetchDocumentSettings = async () => {
    if (!eid) return;
    setIsLoadingSettings(true);
    try {
      const res = await axiosInstance.get(
        `/employee-document-settings/employee/${eid}`
      );
      const record = res.data?.data || {};
      const data = record?.documents ?? record;
      const docs = Array.isArray(data) ? data : [];

      setSettingId(record?._id || null);
      // Absent on records written before the flag existed - those predate the
      // instruction, so they are treated as already configured.
      setIsSettingConfigured(record?.isConfigured !== false);
      setDocumentSettings(docs.length === 0 ? defaultSettings() : docs);
    } catch (err: any) {
      console.error('Failed to fetch document settings', err);
      setSettingId(null);
      setIsSettingConfigured(true);
      setDocumentSettings(defaultSettings());
    } finally {
      setIsLoadingSettings(false);
    }
  };

  /**
   * An employee marked "no RTW check" has these three switched off for them,
   * and the checkbox is disabled. Pulled out of the dialog so the bulk buttons
   * honour the same rule rather than overriding it.
   */
  const isAutoDisabledDocument = (name: string) =>
    !!userData?.noRtwCheck &&
    ['Immigration Status', 'Right to Work', 'Passport'].includes(name);

  /**
   * Writes the whole document list and reflects it locally. Saving is what
   * marks the settings configured, so the first-time instruction goes away
   * once an admin has made any choice at all - including "none of these".
   */
  const persistSettings = async (updatedDocs: any[]) => {
    setDocumentSettings(updatedDocs);

    if (!settingId) {
      console.error('No document setting record to update');
      return;
    }

    setIsSavingSettings(true);
    try {
      await axiosInstance.patch(`/employee-document-settings/${settingId}`, {
        documents: updatedDocs
      });
      setIsSettingConfigured(true);
      // The required list drives the compliance badges, so re-read them.
      fetchData();
    } catch (e) {
      console.error('Failed to update setting', e);
    } finally {
      setIsSavingSettings(false);
    }
  };

  /**
   * Documents switched off automatically for an employee with no
   * right-to-work check can never be required, so they are left out of the
   * "is everything selected?" question - otherwise the button could never
   * reach its "all required" state for those employees.
   */
  const selectableSettings = documentSettings.filter(
    (d) => !isAutoDisabledDocument(d.name)
  );

  const allSelectableRequired =
    selectableSettings.length > 0 &&
    selectableSettings.every((d) => d.isRequired);

  const handleToggleSetting = (name: string, checked: boolean) => {
    persistSettings(
      documentSettings.map((d) =>
        d.name === name ? { ...d, isRequired: checked } : d
      )
    );
  };

  /**
   * Select all / unselect all. The documents switched off automatically for an
   * employee with no right-to-work check are left alone - the bulk buttons
   * must not turn back on what that setting deliberately turned off.
   */
  const handleSetAllSettings = (isRequired: boolean) => {
    persistSettings(
      documentSettings.map((d) =>
        isAutoDisabledDocument(d.name)
          ? { ...d, isRequired: false }
          : { ...d, isRequired }
      )
    );
  };

  // Clean up camera on unmount or dialog close
  useEffect(() => {
    if (!isDialogOpen) {
      stopCamera();
      clearCaptureState();
    }
    return () => {
      stopCamera();
      if (capturedPreviewRef.current) {
        URL.revokeObjectURL(capturedPreviewRef.current);
        capturedPreviewRef.current = null;
      }
    };
  }, [isDialogOpen]);

  // --- Computed Options for React Select ---
  const selectOptions = useMemo(() => {
    const uploadedTitles = documents.map((d) => d.documentTitle.trim());
    const referenceCount = uploadedTitles.filter(
      (t) => t === 'Reference'
    ).length;

    // Only the documents this employee's settings mark as required.
    let dynamicRequiredList = documentSettings
      .filter((d) => d.isRequired)
      .map((d) => d.name as string);

    if (userData?.noRtwCheck) {
      dynamicRequiredList = dynamicRequiredList.filter(
        (req) =>
          ![
            'Immigration Status',
            'Right to Work',
            'Passport',
            'Ni number/Driving licence'
          ].includes(req)
      );
    } else if (userData?.isBritish) {
      dynamicRequiredList = dynamicRequiredList.filter(
        (req) =>
          !['Immigration Status', 'Right to Work', 'Passport'].includes(req)
      );
    } else {
      dynamicRequiredList = dynamicRequiredList.filter(
        (req) => req !== 'Ni number/Driving licence'
      );
    }

    const filterUploaded = (list: string[]) => {
      return list
        .filter((title) => {
          if (title === 'Reference') {
            return referenceCount < MIN_REFERENCE_COUNT;
          }
          return !uploadedTitles.includes(title);
        })
        .map((title) => ({ label: title, value: title }));
    };

    const requiredOpts = filterUploaded(dynamicRequiredList);
    // const optionalOpts = filterUploaded(OPTIONAL_DOCUMENTS_LIST);

    return [
      {
        label: 'Required Documents (Missing)',
        options: requiredOpts
      },
      // {
      //   label: 'Optional Documents',
      //   options: optionalOpts
      // },
      {
        label: 'Custom',
        options: [{ label: '+ Other (Type Manually)', value: 'Other' }]
      }
    ];
  }, [documents, userData, documentSettings]);

  // --- Helpers ---
  const clearCaptureState = () => {
    setCapturedImageFile(null);
    if (capturedPreviewRef.current) {
      URL.revokeObjectURL(capturedPreviewRef.current);
      capturedPreviewRef.current = null;
    }
    setCapturedImagePreview(null);
  };

  // --- Camera Handlers ---
  const startCamera = async () => {
    clearCaptureState();
    setUploadError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      cameraStreamRef.current = stream;
      setIsCameraOpen(true);
    } catch (err) {
      console.error('Camera access denied:', err);
      setUploadError(
        'Camera access denied. Please check your browser permissions.'
      );
    }
  };

  const stopCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setIsCameraOpen(false);
  };

  /*
   * The <video> is only mounted once the camera view renders, so the stream is
   * attached here rather than on a timer from startCamera - a slow render used
   * to leave the preview black.
   */
  useEffect(() => {
    if (isCameraOpen && videoRef.current && cameraStreamRef.current) {
      videoRef.current.srcObject = cameraStreamRef.current;
    }
  }, [isCameraOpen]);

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      context?.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            const file = new File([blob], `capture-${Date.now()}.jpg`, {
              type: 'image/jpeg'
            });
            const previewUrl = URL.createObjectURL(blob);
            capturedPreviewRef.current = previewUrl;
            setCapturedImageFile(file);
            setCapturedImagePreview(previewUrl);
            stopCamera();
          }
        },
        'image/jpeg',
        0.9
      );
    }
  };

  const retakePhoto = () => {
    clearCaptureState();
    startCamera();
  };

  const acceptPhoto = () => {
    if (capturedImageFile) {
      uploadMultipleFiles([capturedImageFile]);
      clearCaptureState();
    }
  };

  // --- Handlers ---
  const handleOpenCreate = () => {
    setEditingDoc(null);
    setSelectedOption(null);
    setCustomDocTitle('');
    setNote('');
    setUploadedDocUrls([]);
    setFilesToUpload([]);
    setUploadError(null);
    setUploadProgress(0);
    stopCamera();
    clearCaptureState();
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (doc: TEmployeeDocument) => {
    setEditingDoc(doc);
    const isStandard = [
      ...REQUIRED_DOCUMENTS_LIST,
      // ...OPTIONAL_DOCUMENTS_LIST
    ].includes(doc.documentTitle);

    if (isStandard) {
      setSelectedOption({ label: doc.documentTitle, value: doc.documentTitle });
      setCustomDocTitle('');
    } else {
      setSelectedOption({ label: '+ Other (Type Manually)', value: 'Other' });
      setCustomDocTitle(doc.documentTitle);
    }

    setNote(doc.note || '');
    setUploadedDocUrls(doc.documentUrl || []);
    setFilesToUpload([]);
    setUploadError(null);
    setUploadProgress(0);
    stopCamera();
    clearCaptureState();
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
          className="bg-medicareLink hover:bg-medicareLink/90"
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

    let finalTitle = selectedOption?.value;
    if (finalTitle === 'Other') {
      finalTitle = customDocTitle.trim();
    }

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
        note: note.trim() || undefined
      };

      if (editingDoc) {
        await axiosInstance.patch(
          `/employee-documents/${editingDoc._id}`,
          payload
        );
      } else {
        await axiosInstance.post('/employee-documents', payload);
      }

      setIsDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Failed to save document:', error);
      setUploadError('Failed to save document details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (docId: string) => {
    if (!confirm('Are you sure you want to delete this document?')) return;
    try {
      await axiosInstance.delete(`/employee-documents/${docId}`);
      setDocuments((prev) => prev.filter((d) => d._id !== docId));
      fetchData();
    } catch (error) {
      console.error('Delete failed', error);
    }
  };

  const customSelectStyles = {
    control: (base: any) => ({
      ...base,
      borderColor: '#e5e7eb',
      boxShadow: 'none',
      '&:hover': { borderColor: '#a1a1aa' },
      padding: '2px',
      fontSize: '0.875rem',
      borderRadius: '0.375rem'
    }),
    option: (base: any, state: any) => ({
      ...base,
      fontSize: '0.875rem',
      backgroundColor: state.isSelected
        ? '#0f172a'
        : state.isFocused
          ? '#f3f4f6'
          : 'white',
      color: state.isSelected ? 'white' : '#1f2937'
    }),
    groupHeading: (base: any) => ({
      ...base,
      fontSize: '0.75rem',
      color: '#6b7280',
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: '0.05em'
    })
  };

  return (
    <div className="w-full space-y-6">
      {/* 1. Header & Actions */}
      <div className="flex flex-col gap-4 ">
        <div>
          <h3 className="text-2xl font-bold tracking-tight text-black">
            Documents
          </h3>
        </div>

        <div className="flex items-center justify-between gap-2">
          {/* Action Required sits on the toolbar rather than in a panel of its
              own: it is a thing to act on, so it belongs with the actions. The
              missing documents are listed in its dialog, not inline - the list
              was as long as the table it sat above. Nothing is shown when the
              employee is compliant; no news is good news. */}
          {!isLoading &&
            complianceStatus &&
            complianceStatus.missingDocuments.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsActionDialogOpen(true)}
                className="border-red-200 bg-red-50 text-xs text-red-700 hover:bg-red-100 hover:text-red-800"
                title="View missing mandatory documents"
              >
                <AlertCircle className="mr-1 h-4 w-4" />
                Action Required ({complianceStatus.missingDocuments.length})
              </Button>
            )}

          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setIsSettingsOpen(true);
                fetchDocumentSettings();
              }}
              className="text-xs"
              title="Document Settings"
            >
              <Settings className="mr-1 h-4 w-4" /> Settings
            </Button>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button
                  onClick={handleOpenCreate}
                  className="bg-medicareLink text-white shadow-sm hover:bg-medicareLink/90"
                >
                  <Plus className="mr-2 h-4 w-4" /> Upload Document
                </Button>
              </DialogTrigger>

              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                  <DialogTitle>
                    {editingDoc ? 'Edit Document' : 'Upload New Document'}
                  </DialogTitle>
                  <DialogDescription>
                    Select the document type and attach the corresponding
                    file(s).
                  </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-5 py-4">
                  <div className="space-y-2">
                    <Label>
                      Document Title <span className="text-red-500">*</span>
                    </Label>
                    <ReactSelect
                      options={selectOptions}
                      value={selectedOption}
                      onChange={setSelectedOption}
                      placeholder="Search or Select Document..."
                      styles={customSelectStyles}
                    />
                    {selectedOption?.value === 'Other' && (
                      <div className="mt-2 duration-200 animate-in fade-in zoom-in-95">
                        <Input
                          placeholder="Type custom document name..."
                          value={customDocTitle}
                          onChange={(e) => setCustomDocTitle(e.target.value)}
                          className="bg-gray-50"
                          required
                        />
                      </div>
                    )}
                  </div>

                  {/* Note Field */}
                  <div className="space-y-2">
                    <Label htmlFor="doc-note">
                      Note{' '}
                      <span className="text-xs font-normal text-black">
                        (Optional)
                      </span>
                    </Label>
                    <Textarea
                      id="doc-note"
                      placeholder="Add any relevant notes about this document..."
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="resize-none bg-gray-50 text-sm"
                      rows={3}
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>
                        File Attachment <span className="text-red-500">*</span>
                      </Label>
                      {!isCameraOpen &&
                        !capturedImagePreview &&
                        !isUploading && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={startCamera}
                            className="text-xs font-medium"
                          >
                            <Camera className="mr-2 h-3.5 w-3.5" /> Take Photo
                          </Button>
                        )}
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={handleFileSelect}
                      className="hidden"
                      multiple
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                      disabled={
                        isUploading || isCameraOpen || !!capturedImagePreview
                      }
                    />

                    {/* --- CAMERA / PREVIEW / DRAG & DROP AREA --- */}
                    {isCameraOpen ? (
                      <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-lg bg-black text-center shadow-inner">
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          className="h-auto max-h-[350px] w-full object-cover"
                        />
                        <canvas ref={canvasRef} className="hidden" />
                        <div className="absolute bottom-4 flex gap-3">
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={stopCamera}
                          >
                            <X className="mr-1 h-4 w-4" /> Cancel
                          </Button>
                          <Button
                            type="button"
                            className="bg-white font-semibold text-black hover:bg-gray-200"
                            size="sm"
                            onClick={capturePhoto}
                          >
                            <Camera className="mr-2 h-4 w-4" /> Capture
                          </Button>
                        </div>
                      </div>
                    ) : capturedImagePreview ? (
                      <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-lg bg-gray-900 p-2 text-center shadow-inner">
                        <img
                          src={capturedImagePreview}
                          alt="Captured Preview"
                          className="h-auto max-h-[350px] w-full rounded-md object-contain"
                        />
                        <div className="absolute bottom-4 flex gap-3">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={retakePhoto}
                            className="bg-white/90 text-black backdrop-blur-sm hover:bg-white"
                          >
                            <RefreshCw className="mr-2 h-4 w-4" /> Retake
                          </Button>
                          <Button
                            type="button"
                            className="bg-medicareLink text-white shadow-md hover:bg-medicareLink/90"
                            size="sm"
                            onClick={acceptPhoto}
                          >
                            <Check className="mr-2 h-4 w-4" /> Accept & Upload
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div
                          onClick={() =>
                            !isUploading && fileInputRef.current?.click()
                          }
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
                                or drag and drop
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
                            {/* One list over uploadedDocUrls, so every row's
                            remove button carries the index the file actually
                            has. Walking filesToUpload separately meant the
                            saved files and the new ones were listed under
                            each other's indexes while editing. */}
                            <div className="max-h-40 space-y-1 overflow-y-auto">
                              {uploadedDocUrls.map((url, index) => {
                                const newFile =
                                  filesToUpload[index - existingUrlCount];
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
                                      <span
                                        className="truncate"
                                        title={fileName}
                                      >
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
                        !selectedOption ||
                        (selectedOption.value === 'Other' &&
                          !customDocTitle.trim())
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
          </div>
        </div>
      </div>

      {/* 3. Documents Table */}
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
              No documents
            </h3>
            <p className="mt-1 text-sm text-black">
              Upload documents to ensure compliance.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-gray-50">
              <TableRow>
                <TableHead className="w-[35%] font-semibold text-black">
                  Document Title
                </TableHead>
                <TableHead className="w-[20%] font-semibold text-black">
                  Note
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
              {documents.map((doc) => {
                return (
                  <TableRow key={doc._id} className="hover:bg-gray-50">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50">
                          <FileText className="h-4 w-4 text-blue-600" />
                        </div>
                        <div>
                          <span className="font-medium text-black">
                            {doc.documentTitle}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-black">
                      {doc.note ? (
                        <span className="line-clamp-2">{doc.note}</span>
                      ) : (
                        <span className="text-black">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-black">
                      {doc.createdAt
                        ? moment(doc.createdAt).format('DD MMM, YYYY')
                        : '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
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
                        <Button className="border border-solid border-black bg-black text-white hover:bg-black/90 hover:text-white"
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
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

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

      {/* 5. Document Settings Dialog */}
      <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg lg:max-w-6xl">
          <DialogHeader>
            <DialogTitle>Document Settings</DialogTitle>
            <DialogDescription>
              Configure which documents are required for this employee.
              {userData?.noRtwCheck ? (
                <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
                  No RTW Check Enabled
                </span>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          {!isLoadingSettings && (
            <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-2">
              <span className="text-xs text-black">
                {documentSettings.filter((d) => d.isRequired).length} of{' '}
                {documentSettings.length} required
              </span>
              {/* One button that flips. Two buttons meant one of them was
                  always a no-op - "Select All" with everything already
                  selected does nothing, and the label said otherwise. */}
              <Button
                size="sm"
                disabled={isSavingSettings || selectableSettings.length === 0}
                onClick={() => handleSetAllSettings(!allSelectableRequired)}
              >
                {allSelectableRequired
                  ? 'Mark All as Optional'
                  : 'Mark All as Required'}
              </Button>
            </div>
          )}

          {/* Two columns once there is room for them - twenty-two rows in a
              single narrow list meant scrolling past most of them to reach the
              one you wanted. Still one column on smaller screens, where a
              split would squeeze the longer document names. */}
          <div className="grid grid-cols-1 gap-3 py-2 lg:grid-cols-3">
            {isLoadingSettings ? (
              <div className="col-span-full flex items-center justify-center py-4 text-sm text-black">
                Loading settings...
              </div>
            ) : (
              documentSettings.map((doc: any) => {
                const isAutoDisabled = isAutoDisabledDocument(doc.name);
                return (
                  <div
                    key={doc.name}
                    className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 bg-white px-3 py-2 shadow-sm"
                  >
                    <span className="text-sm font-medium text-black">
                      {doc.name}
                    </span>
                    <label className="inline-flex shrink-0 items-center gap-2 text-xs text-black">
                      <Checkbox
                        checked={!!doc.isRequired}
                        disabled={isAutoDisabled || isSavingSettings}
                        onCheckedChange={(checked) =>
                          handleToggleSetting(doc.name, checked === true)
                        }
                      />
                      <span>
                        {isAutoDisabled
                          ? 'Not Required (Auto)'
                          : doc.isRequired
                            ? 'Required'
                            : 'Not Required'}
                      </span>
                    </label>
                  </div>
                );
              })
            )}
          </div>
          <DialogFooter className="mt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsSettingsOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* First-time setup instruction.
          Its own dialog rather than a notice inside Settings: the point is to
          be read before anything is configured, and a banner on a dialog the
          admin has already chosen to open is a step too late. Acknowledging it
          just closes it - they then open Settings themselves. */}
      <Dialog open={isInstructionOpen} onOpenChange={setIsInstructionOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Configure Document Requirements</DialogTitle>
            <DialogDescription>
              Document requirements have not yet been configured for this
              employee, so all documents are currently optional.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1 text-sm text-black">
            <p>
              Open <span className="font-medium">Settings</span> to select the
              documents this employee is required to provide, or use{' '}
              <span className="font-medium">Mark All as Required</span> if they
              all apply.
            </p>
            <p>
              Compliance reporting will then monitor only the documents you have
              selected.
            </p>
          </div>
          <DialogFooter>
            <Button
              size="sm"
              className="bg-medicareLink text-white hover:bg-medicareLink/90"
              onClick={() => setIsInstructionOpen(false)}
            >
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Action Required Dialog */}
      <Dialog open={isActionDialogOpen} onOpenChange={setIsActionDialogOpen}>
        <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="text-red-700">Action Required</DialogTitle>
            <DialogDescription>
              The following mandatory documents are missing for this employee.
            </DialogDescription>
          </DialogHeader>
          {/* Only the list scrolls, so the heading and Close stay put however
              many documents are outstanding. Two columns once there is room -
              at this width a single column of short names left the dialog
              mostly empty. */}
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto py-2 lg:grid-cols-2">
            {complianceStatus?.missingDocuments.map((doc, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                <span className="font-medium">{doc}</span>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsActionDialogOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
