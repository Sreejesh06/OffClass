import { useState, useRef, type ChangeEvent } from 'react';
import { AlertCircle, CheckCircle2, Upload } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { FileCheckIcon } from '@/components/icons/huge';
import { CryptidStrobeSpinner } from '@/components/opensourceui';
import { api } from '../lib/api';
import { cn } from '@/lib/cn';

type UploadStatus = 'idle' | 'presigning' | 'uploading' | 'verifying' | 'success' | 'error';

export function CertificateUpload() {
  const [status, setStatus] = useState<UploadStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg('');
    setSuccessMsg('');
    setStatus('idle');
    setProgress(0);

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('File is over 10 MB. Upload a smaller PDF, JPG, or PNG.');
      return;
    }
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
      setErrorMsg('Unsupported file type. Upload a PDF, JPG, or PNG file.');
      return;
    }

    try {
      setStatus('presigning');

      const presignRes = await api.post('/integrations/certs/presign', {
        name: file.name,
        mimeType: file.type,
      });
      const { uploadUrl, fileKey } = presignRes.data;

      setStatus('uploading');

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.addEventListener('progress', (ev) => {
          if (ev.lengthComputable) {
            setProgress(Math.floor((ev.loaded / ev.total) * 100));
          }
        });
        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error('Upload failed. Check your connection and try again.'));
          }
        });
        xhr.addEventListener('error', () =>
          reject(new Error('Upload failed. Check your connection and try again.')),
        );
        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', file.type);
        xhr.send(file);
      });

      setStatus('verifying');

      await api.post('/integrations/certs/verify', { fileKey });

      setStatus('success');
      setSuccessMsg(
        `Uploaded "${file.name}". It is queued for faculty review and added to your profile.`,
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    } catch (err: unknown) {
      setStatus('error');
      const maybeAxios = err as {
        response?: { data?: { error?: string } };
        message?: string;
      };
      const message =
        maybeAxios?.response?.data?.error ||
        (err instanceof Error
          ? err.message
          : 'Upload failed. Check your file and try again.');
      setErrorMsg(message);
    }
  };

  const isBusy = status === 'uploading' || status === 'presigning' || status === 'verifying';

  return (
    <div className="w-full flex flex-col gap-4">
      <p className="text-sm text-muted-foreground leading-relaxed">
        Upload certificates to earn points and verify your skills. Max <span className="font-mono font-semibold text-foreground tabular-nums">10 MB</span>: PDF, JPG, or PNG.
      </p>

      <button
        type="button"
        disabled={isBusy}
        onClick={() => !isBusy && fileInputRef.current?.click()}
        className={cn(
          'w-full rounded-2xl border-2 border-dashed p-8 text-center flex flex-col items-center gap-3 transition-[border-color,background-color] duration-150 ease-[var(--ease-out)] outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40',
          isBusy
            ? 'cursor-wait border-border bg-secondary/40'
            : 'cursor-pointer border-border bg-secondary/25 hover-fine:hover:border-[#FF5400]/55 hover-fine:hover:bg-secondary/55',
        )}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          accept=".pdf,image/jpeg,image/png"
          className="hidden"
        />

        {status === 'idle' || status === 'error' || status === 'success' ? (
          <>
            <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-card text-[#FF5400]">
              <Upload size={22} />
            </div>
            <div className="space-y-1">
              <span className="block text-sm font-semibold text-foreground">
                Select certificate file to upload
              </span>
              <span className="block font-mono text-[11px] text-muted-foreground">
                PDF · JPEG · PNG (up to 10 MB)
              </span>
            </div>
          </>
        ) : (
          <div className="w-full max-w-xs flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground flex items-center gap-2">
                <CryptidStrobeSpinner size={14} className="text-[#FF5400]" aria-hidden />
                <FileCheckIcon size={15} className="text-[#FF5400]" />
                {status === 'presigning'
                  ? 'Preparing upload…'
                  : status === 'verifying'
                    ? 'Saving certificate…'
                    : 'Uploading file…'}
              </span>
              <span className="font-mono font-semibold text-[#FF5400] tabular-nums">
                {progress}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full w-full origin-left rounded-full bg-[#FF5400] transition-transform duration-150 ease-[var(--ease-out)]"
                style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress / 100))})` }}
              />
            </div>
          </div>
        )}
      </button>

      {errorMsg ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-house-red/25 bg-house-red/10 p-3 text-xs text-house-red">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {successMsg ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-house-green/25 bg-house-green/10 p-3 text-xs text-house-green">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      ) : null}
    </div>
  );
}
