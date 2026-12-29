import { useRef, useState } from 'react';
import { fleetApi, formatApiError } from '../../services/fleet.service.js';
import { resolveImageUrl } from '../../utils/image.js';

export default function AdminImagePicker({ images = [], onChange, max = 8, label = 'Vehicle Images', hint = '' }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [urlDraft, setUrlDraft] = useState('');

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    setError('');
    setInfo('');
    if (!files.length) return;
    if (images.length + files.length > max) {
      setError(`Maximum ${max} images allowed (${images.length} already added)`);
      return;
    }
    const tooBig = files.find((f) => f.size > 4 * 1024 * 1024);
    if (tooBig) {
      setError(`"${tooBig.name}" is larger than 4 MB`);
      return;
    }
    setUploading(true);
    try {
      const data = await fleetApi.uploads.uploadImages(files);
      onChange([...images, ...data.images.map((i) => i.url)]);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setUploading(false);
    }
  };

  const addUrl = () => {
    setError('');
    setInfo('');
    const url = urlDraft.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) {
      setError('Enter a valid http(s) image URL or upload a file');
      return;
    }
    if (images.length >= max) {
      setError(`Maximum ${max} images allowed`);
      return;
    }
    onChange([...images, url]);
    setUrlDraft('');
  };

  const removeImage = async (url) => {
    setError('');
    setInfo('');
    onChange(images.filter((u) => u !== url));
    if (url.startsWith('/uploads/')) {
      try {
        await fleetApi.uploads.removeImage(url);
      } catch {
        setInfo('Removed from this form. Server copy kept because another saved record still references it.');
      }
    }
  };

  return (
    <div className="rounded-xl border border-navy/10 bg-cream/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-navy">{label} ({images.length}/{max})</span>
        <div className="flex gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            onChange={handleFiles}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading || images.length >= max}
            onClick={() => fileRef.current?.click()}
            className="rounded-lg bg-saffron px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy disabled:opacity-50"
          >
            {uploading ? 'Uploading...' : 'Upload Photos'}
          </button>
        </div>
      </div>
      <p className="mt-1 text-[11px] text-navy/55">JPEG, PNG, WebP, or AVIF up to 4 MB each. {hint}</p>

      {error && <div className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
      {info && <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{info}</div>}

      {images.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((url, idx) => (
            <div key={`${url}-${idx}`} className="overflow-hidden rounded-xl border border-navy/10 bg-white">
              <img src={resolveImageUrl(url)} alt={`Vehicle ${idx + 1}`} className="h-24 w-full object-cover" />
              <div className="flex items-center justify-between px-2 py-1.5 text-[11px]">
                <span className="text-navy/60">#{idx + 1}</span>
                <button type="button" onClick={() => removeImage(url)} className="font-semibold text-red-600 hover:underline">
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          placeholder="Or paste an external https:// image URL"
          className="min-w-[220px] flex-1 rounded-lg border border-navy/15 bg-white px-3 py-1.5 text-xs outline-none focus:border-saffron"
        />
        <button type="button" onClick={addUrl} className="rounded-lg border border-navy/20 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">
          Add URL
        </button>
      </div>
    </div>
  );
}
