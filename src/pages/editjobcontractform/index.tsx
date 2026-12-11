import { useEffect, useRef, useState, useMemo } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  MoveLeft,
  Loader2,
  Pencil
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import axiosInstance from '@/lib/axios';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import SignatureCanvas from 'react-signature-canvas';
import { useToast } from '@/components/ui/use-toast';
import { format } from 'date-fns';
import { DATE_FORMAT_FNS } from '@/lib/date-utils';

export default function EditJobContractForm() {
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);
  const [contractType, setContractType] = useState<any>(null);
  const [contractId, setContractId] = useState<string | null>(null);
  const [templateBody, setTemplateBody] = useState('');
  const [appJobData, setAppJobData] = useState<any>(null);

  const [signatureUrl, setSignatureUrl] = useState<string>('');
  const [signatureSaving, setSignatureSaving] = useState(false);
  const [showSignaturePad, setShowSignaturePad] = useState(false);
  const [signatureError, setSignatureError] = useState('');
  const signatureRef = useRef<SignatureCanvas>(null);

  const navigate = useNavigate();
  const { toast } = useToast();
  const { id } = useParams();
  const todayDate = format(new Date(), DATE_FORMAT_FNS);

  const applicant = useMemo(() => userData || {}, [userData]);

  const variablesMap = useMemo(() => {
    const job = userData?.jobId || {};
    return {
      todayDate,
      name: `${applicant.firstName || ''} ${applicant.initial || ''} ${applicant.lastName || ''}`.trim(),
      jobTitle: job.jobTitle || '',
      applicationDate: appJobData?.createdAt ? format(new Date(appJobData.createdAt), DATE_FORMAT_FNS) : '',
      title: applicant.title || '',
      firstName: applicant.firstName || '',
      lastName: applicant.lastName || '',
      dateOfBirth: applicant.dateOfBirth ? format(new Date(applicant.dateOfBirth), DATE_FORMAT_FNS) : '',
      email: applicant.email || '',
      phone: applicant.phone || '',
      nationality: applicant.nationality || '',
      countryOfResidence: applicant.countryOfResidence || '',
      postalAddressLine1: applicant.postalAddressLine1 || '',
      postalCity: applicant.postalCity || '',
      postalPostCode: applicant.postalPostCode || '',
      postalCountry: applicant.postalCountry || '',
      availableFromDate: applicant.availableFromDate ? format(new Date(applicant.availableFromDate), DATE_FORMAT_FNS) : '',
      admin: 'Medicare Link',
      adminEmail: 'info@medicarelink.co.uk',
      userSignature: '',
    };
  }, [applicant, todayDate, appJobData]);

  const [replacedBody, setReplacedBody] = useState('');

  useEffect(() => {
    if (!templateBody) {
      setReplacedBody('');
      return;
    }
    let text = templateBody;
    if (signatureUrl) {
      text = text.replace(/\[userSignature\]/g, signatureUrl);
    }
    Object.entries(variablesMap).forEach(([key, value]) => {
      if (key === 'userSignature') return;
      text = text.replace(new RegExp(`\\[${key}\\]`, 'g'), String(value));
    });
    text = text.replace(/\[userSignature\]/g, '');
    const signatureRegex = /\[signature\s+id=["'](\d+)["']\]/g;
    const matches = [...text.matchAll(signatureRegex)];
    if (matches.length === 0) {
      setReplacedBody(text);
      return;
    }
    (async () => {
      let resolved = text;
      for (const match of matches) {
        const placeholder = match[0];
        const signatureId = match[1];
        try {
          const res = await axiosInstance.get(`/signature?signatureId=${signatureId}`);
          const url = res.data.data?.result?.[0]?.documentUrl;
          if (url) {
            resolved = resolved.replace(placeholder, url);
          }
        } catch {
          // leave placeholder as-is
        }
      }
      setReplacedBody(resolved);
    })();
  }, [templateBody, variablesMap, signatureUrl]);

  const fetchData = async () => {
    if (!id) { setLoading(false); return; }
    setLoading(true);
    try {
      const [userStatusRes, appJobRes] = await Promise.all([
        axiosInstance.get(`/users/${id}`),
        axiosInstance.get(`/application-job?applicantId=${id}`)
      ]);

      const userStatus = userStatusRes.data?.data;
      const appJob = appJobRes.data?.data?.result?.[0];
      setUserData({ ...userStatus, jobId: appJob?.jobId || null });
      setAppJobData(appJob);

      if (userStatus.jobContractTemplate) {
        setTemplateBody(userStatus.jobContractTemplate);
      }
      if (userStatus.contractTypeId) {
        const ctRes = await axiosInstance.get(`/contract-type/${userStatus.contractTypeId}`);
        setContractType(ctRes.data.data);
        if (!userStatus.jobContractTemplate) {
          setTemplateBody(ctRes.data.data.body);
        }
      }

      let existingData = null;
      try {
        const dataRes = await axiosInstance.get(`/job-contracts?userId=${id}`);
        existingData = Array.isArray(dataRes.data.data.result)
          ? dataRes.data.data.result[0]
          : (Array.isArray(dataRes.data.data) ? dataRes.data.data[0] : dataRes.data.data);
      } catch {
        console.log('No existing job contract found.');
      }

      if (existingData) {
        setContractId(existingData._id);
        setSignatureUrl(existingData.signatureUrl || '');
      }

      setLoading(false);
    } catch (error: any) {
      console.error(error);
      toast({ title: 'Error', description: 'Failed to load user information.', variant: 'destructive' });
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const handleSaveSignature = async () => {
    if (!signatureRef.current) return;
    const dataUrl = signatureRef.current.toDataURL();
    if (!dataUrl) return;
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], 'signature.png', { type: 'image/png' });
    const formData = new FormData();
    formData.append('entityId', id || '');
    formData.append('file_type', 'careerDoc');
    formData.append('file', file);
    setSignatureSaving(true);
    try {
      const response = await axiosInstance.post('/documents', formData);
      if (response.status === 200) {
        const url = response.data?.data?.fileUrl || response.data?.data?.url || response.data?.url;
        if (url) {
          setSignatureUrl(url);
          setShowSignaturePad(false);
        }
      }
    } catch (error) {
      console.error('Error uploading signature:', error);
    } finally {
      setSignatureSaving(false);
    }
  };

  const handleClearSignature = () => {
    signatureRef.current?.clear();
  };

  const onSubmit = async () => {
    if (!id) return;
    setSignatureError('');
    if (!signatureUrl) {
      setSignatureError('Signature is required');
      return;
    }
    setSubmitting(true);
    try {
      const finalContent = replacedBody;
      const payload: any = {
        userId: id,
        contractTypeId: contractType?._id,
        contractContent: finalContent,
      };
      if (signatureUrl) {
        payload.signatureUrl = signatureUrl;
      }

      if (contractId) {
        await axiosInstance.patch(`/job-contracts/${contractId}`, payload);
        toast({ title: 'Success', description: 'Job contract updated successfully.' });
      } else {
        await axiosInstance.post('/job-contracts', payload);
        toast({ title: 'Success', description: 'Job contract submitted successfully.' });
      }

      await axiosInstance.patch(`/users/${id}`, { jobContractDone: true });
      navigate(-1);
    } catch (error: any) {
      console.error('Error submitting job contract:', error);
      toast({
        title: 'Submission Failed',
        description: error?.response?.data?.message || 'Could not save job contract.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderTextWithImages = (text: string, keyPrefix: string) => {
    const imgRegex = /https?:\/\/[^\s]+\.(png|jpg|jpeg|gif|webp|svg)(\?[^\s]*)?/gi;
    const parts: JSX.Element[] = [];
    let lastIdx = 0;
    let m: RegExpExecArray | null;
    while ((m = imgRegex.exec(text)) !== null) {
      if (m.index > lastIdx) {
        parts.push(<span key={`${keyPrefix}-t-${lastIdx}`}>{text.slice(lastIdx, m.index)}</span>);
      }
      parts.push(
        <img
          key={`${keyPrefix}-img-${m.index}`}
          src={m[0]}
          alt="signature"
          className="inline-block h-12 object-contain"
        />
      );
      lastIdx = m.index + m[0].length;
    }
    if (lastIdx < text.length) {
      parts.push(<span key={`${keyPrefix}-t-${lastIdx}`}>{text.slice(lastIdx)}</span>);
    }
    return parts.length > 0 ? parts : text;
  };

  const renderFormattedText = (text: string) => {
    const centerParts = text.split(/(<center>|<\/center>)/g);
    const allElements: JSX.Element[] = [];
    let isCentered = false;
    let centerIndex = 0;

    centerParts.forEach((part) => {
      if (part === '<center>') { isCentered = true; return; }
      if (part === '</center>') { isCentered = false; centerIndex++; return; }
      if (!part.trim()) return;

      const lines = part.split('\n');
      const localElements: JSX.Element[] = [];

      lines.forEach((line, i) => {
        if (i > 0) localElements.push(<br key={`nl-${i}`} />);

        const headerMatch = line.match(/^<header>(.*)<\/header>$/);
        const subtitleMatch = line.match(/^<subtitle>(.*)<\/subtitle>$/);

        if (headerMatch) {
          const inner = headerMatch[1];
          const innerEls: JSX.Element[] = [];
          let lastIdx = 0;
          const tagRx = /<(b|i)>(.*?)<\/\1>/g;
          let m;
          while ((m = tagRx.exec(inner)) !== null) {
            if (m.index > lastIdx) innerEls.push(<span key={`h-${i}-${lastIdx}`}>{inner.slice(lastIdx, m.index)}</span>);
            const T = m[1] === 'b' ? 'strong' : 'em';
            innerEls.push(<T key={`h-${i}-${m.index}`}>{m[2]}</T>);
            lastIdx = m.index + m[0].length;
          }
          if (lastIdx < inner.length) innerEls.push(<span key={`h-${i}-${lastIdx}`}>{inner.slice(lastIdx)}</span>);
          localElements.push(<div key={`header-${i}`} style={{ fontWeight: 'bold', fontSize: '18px', margin: '8px 0' }}>{innerEls}</div>);
          return;
        }

        if (subtitleMatch) {
          const inner = subtitleMatch[1];
          const innerEls: JSX.Element[] = [];
          let lastIdx = 0;
          const tagRx = /<(b|i)>(.*?)<\/\1>/g;
          let m;
          while ((m = tagRx.exec(inner)) !== null) {
            if (m.index > lastIdx) innerEls.push(<span key={`s-${i}-${lastIdx}`}>{inner.slice(lastIdx, m.index)}</span>);
            const T = m[1] === 'b' ? 'strong' : 'em';
            innerEls.push(<T key={`s-${i}-${m.index}`}>{m[2]}</T>);
            lastIdx = m.index + m[0].length;
          }
          if (lastIdx < inner.length) innerEls.push(<span key={`s-${i}-${lastIdx}`}>{inner.slice(lastIdx)}</span>);
          localElements.push(<div key={`subtitle-${i}`} style={{ fontSize: '15px', margin: '6px 0' }}>{innerEls}</div>);
          return;
        }

        const brParts = line.split(/(<br\s*\/?>)/g);
        brParts.forEach((seg, j) => {
          if (/<br\s*\/?>/.test(seg)) {
            localElements.push(<br key={`br-${i}-${j}`} />);
            return;
          }
          let lastIndex = 0;
          const tagRegex = /<(b|i)>(.*?)<\/\1>/g;
          let match;
          while ((match = tagRegex.exec(seg)) !== null) {
            if (match.index > lastIndex) {
              const chunk = seg.slice(lastIndex, match.index);
              const chunkWithImg = renderTextWithImages(chunk, `t-${i}-${j}-${lastIndex}`);
              if (Array.isArray(chunkWithImg)) {
                localElements.push(...chunkWithImg);
              } else {
                localElements.push(<span key={`t-${i}-${j}-${lastIndex}`}>{chunkWithImg}</span>);
              }
            }
            const filteredContent = renderTextWithImages(match[2], `tagc-${i}-${j}-${match.index}`);
            const Tag = match[1] === 'b' ? 'strong' : 'em';
            localElements.push(
              <Tag key={`tag-${i}-${j}-${match.index}`}>
                {filteredContent}
              </Tag>
            );
            lastIndex = match.index + match[0].length;
          }
          if (lastIndex < seg.length) {
            const remaining = seg.slice(lastIndex);
            const remainingWithImg = renderTextWithImages(remaining, `tr-${i}-${j}-${lastIndex}`);
            if (Array.isArray(remainingWithImg)) {
              localElements.push(...remainingWithImg);
            } else {
              localElements.push(<span key={`tr-${i}-${j}-${lastIndex}`}>{remainingWithImg}</span>);
            }
          }
        });
      });

      if (isCentered) {
        allElements.push(<div key={`center-${centerIndex}`} style={{ textAlign: 'center' }}>{localElements}</div>);
      } else {
        allElements.push(...localElements);
      }
    });

    return allElements;
  };

  if (loading) {
    return (
      <div className="flex justify-center py-6">
        <BlinkingDots size="large" color="bg-medicareLink" />
      </div>
    );
  }

  if (!templateBody) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <Card className="w-full max-w-lg border-t-4 border-t-yellow-500 p-8 text-center shadow-lg">
          <CardTitle className="mb-4 text-2xl text-yellow-600">No Contract Type Assigned</CardTitle>
          <CardDescription className="mb-6 text-base">
            This applicant does not have a contract type assigned. Please assign one via the recruitment actions tab.
          </CardDescription>
          <Button className="mx-auto" onClick={() => navigate(-1)}>Go Back</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen justify-center">
      <div className="w-full">
        <Card className="overflow-hidden border-0 shadow-xl">
          <CardHeader className="border-b border-gray-100 bg-white pb-6 pt-8">
            <CardTitle className="text-2xl font-bold text-medicareLink">
              <div className="flex flex-row items-center justify-between">
                <div>Edit Job Contract</div>
                <Button
                  className="border-none bg-medicareLink text-white hover:bg-medicareLink/90"
                  onClick={() => navigate(-1)}
                >
                  <MoveLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
              </div>
            </CardTitle>
            <CardDescription>
              Review and update the job contract details.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-4 md:p-8 space-y-6">
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 md:p-6">
              <div className="text-sm text-gray-700 leading-relaxed">
                {renderFormattedText(replacedBody)}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-base font-medium">
                Signature <span className="text-red-500">*</span>
              </label>

              {signatureUrl && !showSignaturePad ? (
                <div className="flex flex-col items-start gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4 max-w-sm">
                  <img
                    src={signatureUrl}
                    alt="Signature"
                    className="h-16 rounded border border-gray-300 bg-white object-contain"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button className="border border-solid border-black bg-black text-white hover:bg-black/90 hover:text-white"
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setShowSignaturePad(true);
                        setTimeout(() => signatureRef.current?.clear(), 100);
                      }}
                    >
                      <Pencil className="mr-1 h-4 w-4" /> Update Signature
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-lg border border-gray-300 bg-white max-w-sm">
                    <SignatureCanvas
                      ref={signatureRef}
                      penColor="black"
                      canvasProps={{
                        width: 400,
                        height: 120,
                        className: 'rounded-lg signature-canvas w-full max-w-sm',
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleClearSignature}
                      disabled={signatureSaving}
                    >
                      Clear
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSaveSignature}
                      disabled={signatureSaving}
                      className="bg-medicareLink text-white hover:bg-medicareLink/90"
                    >
                      {signatureSaving ? (
                        <>
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        'Save Signature'
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {signatureError && (
                <p className="text-sm text-red-500">{signatureError}</p>
              )}
            </div>

            <div className="flex justify-end border-t border-gray-100 pt-6">
              <Button
                type="button"
                size="lg"
                disabled={submitting || signatureSaving}
                onClick={onSubmit}
                className="h-12 w-full min-w-[200px] bg-medicareLink text-base text-white hover:bg-medicareLink/90 md:w-auto"
              >
                {submitting ? 'Saving...' : contractId ? 'Update' : 'Submit'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
