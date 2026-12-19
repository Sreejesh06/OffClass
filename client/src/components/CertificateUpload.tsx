import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import { AlertCircle, CheckCircle2, Plus, Upload } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { FileCheckIcon } from '@/components/icons/huge';
import { CryptidStrobeSpinner } from '@/components/opensourceui';
import { api } from '../lib/api';
import { cn } from '@/lib/cn';

type UploadStatus =
  | 'idle'
  | 'presigning'
  | 'uploading'
  | 'verifying'
  | 'success'
  | 'error';

export interface CertificateUploadProps {
  onClose?: () => void;
  onUploaded?: (fileName: string) => void;
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

export function CertificateUpload({
  onClose,
  onUploaded,
}: CertificateUploadProps = {}) {
  const [status, setStatus] = useState<UploadStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [uploadedName, setUploadedName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const clearInput = () => {
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const processFile = async (file: File) => {
    setErrorMsg('');
    setUploadedName('');
    setStatus('idle');
    setProgress(0);

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('File is over 10 MB. Upload a smaller PDF, JPG, or PNG.');
      setStatus('error');
      clearInput();
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setErrorMsg('Unsupported file type. Upload a PDF, JPG, or PNG file.');
      setStatus('error');
      clearInput();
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
            reject(
              new Error('Upload failed. Check your connection and try again.'),
            );
          }
        });
        xhr.addEventListener('error', () =>
          reject(
            new Error('Upload failed. Check your connection and try again.'),
          ),
        );
        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', file.type);
        xhr.send(file);
      });

      setStatus('verifying');

      await api.post('/integrations/certs/verify', { fileKey });

      setStatus('success');
      setUploadedName(file.name);
      clearInput();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      onUploaded?.(file.name);
    } catch (err: unknown) {
      setStatus('error');
      clearInput();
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

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processFile(file);
  };

  const isBusy =
    status === 'uploading' || status === 'presigning' || status === 'verifying';

  const handleDragEnter = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isBusy) setIsDragging(true);
  };

  const handleDragOver = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isBusy && !isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isBusy) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleUploadAnother = () => {
    setStatus('idle');
    setProgress(0);
    setErrorMsg('');
    setUploadedName('');
    clearInput();
    fileInputRef.current?.click();
  };

  return (
    <div className="w-full flex flex-col gap-4">
      <input
        id="certificate-file-input"
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        accept=".pdf,image/jpeg,image/png"
        aria-label="Upload certificate file"
        className="hidden"
      />

      {status === 'success' ? (
        <div
          role="status"
          className="rounded-2xl border border-house-green/30 bg-house-green/10 p-5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              size={20}
              className="mt-0.5 shrink-0 text-house-green"
            />
            <div className="space-y-1 min-w-0">
              <p className="text-sm font-semibold text-foreground break-words">
                Uploaded &ldquo;{uploadedName}&rdquo; (Pending review)
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                You can track its status right now under Certifications on your profile. Points will be added once faculty approves it.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleUploadAnother}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors duration-150 hover-fine:hover:bg-secondary cursor-pointer"
            >
              <Plus size={13} />
              <span>Upload another</span>
            </button>
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[34px] items-center rounded-full bg-[#FF5400] px-5 text-xs font-semibold text-white transition-[transform,opacity] duration-150 hover-fine:hover:opacity-92 active:scale-[0.97] cursor-pointer"
              >
                Done
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => !isBusy && fileInputRef.current?.click()}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            'w-full rounded-2xl border-2 border-dashed p-8 text-center flex flex-col items-center gap-3 transition-[border-color,background-color] duration-150 ease-[var(--ease-out)] outline-none focus-visible:ring-2 focus-visible:ring-[#FF5400]/40',
            isBusy
              ? 'cursor-wait border-border bg-secondary/40'
              : isDragging
                ? 'cursor-copy border-[#FF5400] bg-[#FF5400]/[0.08]'
                : 'cursor-pointer border-border bg-secondary/25 hover-fine:hover:border-[#FF5400]/55 hover-fine:hover:bg-secondary/55',
          )}
        >
          {!isBusy ? (
            <>
              <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-card text-[#FF5400]">
                <Upload size={22} />
              </div>
              <div className="space-y-1">
                <span className="block text-sm font-semibold text-foreground">
                  {isDragging
                    ? 'Drop certificate file to upload'
                    : 'Drop certificate here or click to browse'}
                </span>
                <span className="block font-mono text-[11px] text-muted-foreground">
                  PDF · JPG · PNG · Up to 10 MB
                </span>
              </div>
            </>
          ) : (
            <div className="w-full max-w-xs flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground flex items-center gap-2">
                  <CryptidStrobeSpinner
                    size={14}
                    className="text-[#FF5400]"
                    aria-hidden
                  />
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
                  style={{
                    transform: `scaleX(${Math.min(1, Math.max(0, progress / 100))})`,
                  }}
                />
              </div>
            </div>
          )}
        </button>
      )}

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-house-red/25 bg-house-red/10 p-3 text-xs text-house-red"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}
    </div>
  );
}
