import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  MapPin,
  MessageCircleHeart,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { ALL_COUNTRIES, getCitiesForRegion, getRegionsForCountry } from '../../data/locations';
import { OperationType, db, handleFirestoreError } from '../../lib/firebase';
import { uploadImageToImageKit } from '../../lib/imagekit';
import { useAuth } from '../../contexts/AuthContext';
import type { PicturePost, PostStatus } from '../../types';

const PRESET_CATEGORIES = ['Featured', 'Meetup', 'Social', 'Lifestyle', 'Travel', 'Friends', 'VIP'];

interface AdminManagePicturesProps {
  posts: PicturePost[];
}

interface PendingUploadItem {
  id: string;
  url: string;
  fileName: string;
}

export function AdminManagePictures({ posts }: AdminManagePicturesProps) {
  const { firebaseUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [editingPost, setEditingPost] = useState<PicturePost | null>(null);
  const [queuedImages, setQueuedImages] = useState<PendingUploadItem[]>([]);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [country, setCountry] = useState(ALL_COUNTRIES[0]);
  const [region, setRegion] = useState(() => getRegionsForCountry(ALL_COUNTRIES[0])[0] || '');
  const [city, setCity] = useState(() => {
    const r = getRegionsForCountry(ALL_COUNTRIES[0])[0] || '';
    return getCitiesForRegion(ALL_COUNTRIES[0], r)[0] || '';
  });
  const [category, setCategory] = useState('Featured');
  const [status, setStatus] = useState<PostStatus>('published');
  const [showPreview, setShowPreview] = useState(true);

  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // List filter state
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | PostStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const availableRegions = getRegionsForCountry(country);
  const availableCities = getCitiesForRegion(country, region);

  const resetForm = () => {
    setEditingPost(null);
    setQueuedImages([]);
    setTitle('');
    setCaption('');
    setCategory('Featured');
    setStatus('published');
    setError(null);
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setError(null);
    setSuccess(null);
    setUploadingCount(files.length);

    const uploadedItems: PendingUploadItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const res = await uploadImageToImageKit({
          file,
          folder: '/public-gallery',
          authMode: 'admin',
          onProgress: (pct) => {
            const overall = Math.round(((i + pct / 100) / files.length) * 100);
            setUploadProgress(overall);
          },
        });
        uploadedItems.push({
          id: `${Date.now()}_${i}`,
          url: res.url,
          fileName: file.name,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'One or more uploads failed.');
      }
    }

    if (uploadedItems.length > 0) {
      if (editingPost) {
        setQueuedImages([uploadedItems[0]]);
      } else {
        setQueuedImages((prev) => [...prev, ...uploadedItems]);
      }
    }
    setUploadingCount(0);
    setUploadProgress(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setError(null);
    setSuccess(null);

    const cleanTitle = title.trim().slice(0, 140);
    if (cleanTitle.length < 2) {
      setError('Please enter a picture title (at least 2 characters).');
      return;
    }

    const imagesToSave = editingPost
      ? [queuedImages[0]?.url || editingPost.imageUrl]
      : queuedImages.map((q) => q.url);

    if (imagesToSave.length === 0 || !imagesToSave[0]) {
      setError('Please upload at least one picture first.');
      return;
    }

    setSaving(true);
    try {
      if (editingPost) {
        await updateDoc(doc(db, 'posts', editingPost.postId), {
          title: cleanTitle,
          userName: 'Website Administrator',
          imageUrl: imagesToSave[0],
          caption: caption.trim().slice(0, 1200),
          country: country.trim().slice(0, 80),
          region: (region || availableRegions[0] || '').slice(0, 80),
          city: (city || availableCities[0] || '').slice(0, 80),
          category: (category.trim() || 'Featured').slice(0, 60),
          status,
          updatedAt: serverTimestamp(),
        });
        setSuccess('Picture post updated successfully.');
        resetForm();
      } else {
        for (let idx = 0; idx < imagesToSave.length; idx++) {
          const postId = `post_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
          const itemTitle =
            imagesToSave.length > 1 ? `${cleanTitle} (${idx + 1})` : cleanTitle;
          await setDoc(doc(db, 'posts', postId), {
            postId,
            title: itemTitle.slice(0, 140),
            userId: firebaseUser.uid,
            userName: 'Website Administrator',
            imageUrl: imagesToSave[idx],
            caption: caption.trim().slice(0, 1200),
            country: country.trim().slice(0, 80),
            region: (region || availableRegions[0] || '').slice(0, 80),
            city: (city || availableCities[0] || '').slice(0, 80),
            category: (category.trim() || 'Featured').slice(0, 60),
            status,
            likesCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setSuccess(
          `${imagesToSave.length} ${imagesToSave.length === 1 ? 'picture' : 'pictures'} ${
            status === 'published' ? 'published to the public gallery' : 'saved as unpublished'
          }.`
        );
        resetForm();
      }
    } catch (err) {
      setError('Failed to save picture post. Please check administrator authorization.');
      handleFirestoreError(err, OperationType.WRITE, 'posts');
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (post: PicturePost) => {
    setEditingPost(post);
    setQueuedImages([{ id: post.postId, url: post.imageUrl, fileName: 'Current image' }]);
    setTitle(post.title || '');
    setCaption(post.caption || '');
    const postCountry = ALL_COUNTRIES.includes(post.country) ? post.country : ALL_COUNTRIES[0];
    setCountry(postCountry);
    const regions = getRegionsForCountry(postCountry);
    const postRegion = post.region && regions.includes(post.region) ? post.region : regions[0] || '';
    setRegion(postRegion);
    const cities = getCitiesForRegion(postCountry, postRegion);
    setCity(post.city && cities.includes(post.city) ? post.city : cities[0] || '');
    setCategory(post.category || 'Featured');
    setStatus(post.status || 'published');
    setError(null);
    setSuccess(null);
  };

  const handleTogglePublish = async (post: PicturePost) => {
    const nextStatus: PostStatus = post.status === 'unpublished' ? 'published' : 'unpublished';
    try {
      await updateDoc(doc(db, 'posts', post.postId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `posts/${post.postId}`);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'posts', postId));
      setConfirmDeleteId(null);
      if (editingPost?.postId === postId) resetForm();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `posts/${postId}`);
    }
  };

  const previewUrl = queuedImages[0]?.url || editingPost?.imageUrl || '';
  const previewLocation = [city, region, country].filter(Boolean).join(', ') || 'Worldwide';

  const filteredPosts = posts.filter((p) => {
    const effectiveStatus: PostStatus = p.status === 'unpublished' ? 'unpublished' : 'published';
    if (filterStatus !== 'all' && effectiveStatus !== filterStatus) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = `${p.title || ''} ${p.caption || ''} ${p.country || ''} ${p.category || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold font-display text-white">Manage Pictures</h2>
          <p className="text-xs text-[#B9B0C5] mt-1">
            Upload single or multiple pictures to ImageKit, preview before publishing, edit details, or toggle public visibility.
          </p>
        </div>
        {editingPost && (
          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2 rounded-xl bg-white/5 text-xs font-semibold text-[#B9B0C5] hover:text-white"
          >
            Cancel Edit
          </button>
        )}
      </div>

      {/* Upload & Preview Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 p-5 rounded-2xl bg-[#100D16] border border-white/10 space-y-4"
        >
          {/* Multi-file uploader */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-white">
                {editingPost ? 'Replace Picture (Optional)' : 'Upload Picture(s) via ImageKit'}
              </label>
              <button
                type="button"
                onClick={() => setShowPreview((p) => !p)}
                className="text-xs text-[#FF3D8D] hover:underline"
              >
                {showPreview ? 'Hide Live Preview' : 'Show Live Preview'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={uploadingCount > 0}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#271F36] hover:bg-[#322845] border border-white/10 text-sm font-medium text-white transition-colors disabled:opacity-50"
              >
                {uploadingCount > 0 ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#FF3D8D]" />
                ) : (
                  <ImagePlus className="w-4 h-4 text-[#FF3D8D]" />
                )}
                <span>
                  {uploadingCount > 0
                    ? `Uploading ${uploadProgress}%`
                    : editingPost
                      ? 'Choose Replacement Photo'
                      : 'Select Single or Multiple Pictures'}
                </span>
              </button>
              <span className="text-[11px] text-[#B9B0C5]">JPG, PNG, WEBP supported</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple={!editingPost}
              accept="image/jpeg,image/jpg,image/png,image/webp"
              className="hidden"
              onChange={handleFilesSelected}
            />

            {uploadingCount > 0 && (
              <div className="w-full bg-[#1D1728] rounded-full h-2 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}

            {queuedImages.length > 0 && (
              <div className="flex flex-wrap gap-2.5 pt-1">
                {queuedImages.map((img) => (
                  <div key={img.id} className="relative">
                    <img
                      src={img.url}
                      alt={img.fileName}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover border border-white/15"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setQueuedImages((prev) => prev.filter((item) => item.id !== img.id))
                      }
                      aria-label="Remove picture"
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#B9B0C5] mb-1">
                Picture Title
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Sunset Lounge in Miami"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1D1728] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF3D8D]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B9B0C5] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1D1728] border border-white/10 text-sm text-white"
              >
                {PRESET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#B9B0C5] mb-1">Description</label>
            <textarea
              rows={3}
              maxLength={1200}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a clear description for visitors..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#1D1728] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF3D8D]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#B9B0C5] mb-1">Country</label>
              <select
                value={country}
                onChange={(e) => {
                  const nextC = e.target.value;
                  setCountry(nextC);
                  const nextR = getRegionsForCountry(nextC)[0] || '';
                  setRegion(nextR);
                  setCity(getCitiesForRegion(nextC, nextR)[0] || '');
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-[#1D1728] border border-white/10 text-sm text-white"
              >
                {ALL_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#B9B0C5] mb-1">
                Region / State
              </label>
              <select
                value={region}
                onChange={(e) => {
                  const nextR = e.target.value;
                  setRegion(nextR);
                  setCity(getCitiesForRegion(country, nextR)[0] || '');
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-[#1D1728] border border-white/10 text-sm text-white"
              >
                {availableRegions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#B9B0C5] mb-1">City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#1D1728] border border-white/10 text-sm text-white"
              >
                {availableCities.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#B9B0C5] mb-1">
              Publishing Visibility
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as PostStatus)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#1D1728] border border-white/10 text-sm text-white"
            >
              <option value="published">Published (Visible in Public Gallery)</option>
              <option value="unpublished">Unpublished (Hidden Draft)</option>
            </select>
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}
          {success && (
            <p className="flex items-center gap-1.5 text-xs text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>{success}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={saving || uploadingCount > 0}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-sm font-bold disabled:opacity-50"
          >
            {saving
              ? 'Saving...'
              : editingPost
                ? 'Save Picture Changes'
                : queuedImages.length > 1
                  ? `Publish ${queuedImages.length} Pictures`
                  : status === 'published'
                    ? 'Publish Picture to Gallery'
                    : 'Save as Unpublished'}
          </button>
        </form>

        {/* Live Card Preview */}
        {showPreview && (
          <div className="xl:col-span-5 space-y-2.5">
            <p className="text-xs font-semibold text-[#B9B0C5] uppercase tracking-wider">
              Live Public Gallery Preview
            </p>
            <div className="bg-[#1D1728] border border-white/10 rounded-2xl overflow-hidden">
              <div className="relative aspect-[4/3] bg-[#100D16] flex items-center justify-center">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xs text-[#B9B0C5]/60">Upload a picture to preview</span>
                )}
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#100D16]/90 to-transparent" />
                <div className="absolute bottom-3 left-3.5 right-3.5">
                  <p className="text-base font-bold font-display text-white truncate">
                    {title || 'Picture Title Preview'}
                  </p>
                </div>
              </div>
              <div className="p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#B9B0C5]">
                  <span className="font-semibold text-[#FF3D8D]">{category}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-white/90">
                    <MapPin className="w-3.5 h-3.5 text-[#FF3D8D]" />
                    {previewLocation}
                  </span>
                </div>
                <p className="text-xs text-[#B9B0C5] line-clamp-2">
                  {caption || 'Your picture description will appear here.'}
                </p>
                <div className="pt-2 border-t border-white/10">
                  <div className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-xs font-bold flex items-center justify-center gap-1.5 opacity-95">
                    <MessageCircleHeart className="w-4 h-4" />
                    <span>CHAT ME</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Existing Pictures Management List */}
      <div className="space-y-4 pt-2 border-t border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold font-display text-white">
            All Uploaded Pictures ({filteredPosts.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#B9B0C5] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pictures..."
                className="pl-8 pr-3 py-1.5 rounded-xl bg-[#100D16] border border-white/10 text-xs text-white focus:outline-none focus:border-[#FF3D8D]"
              />
            </div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'all' | PostStatus)}
              className="px-3 py-1.5 rounded-xl bg-[#100D16] border border-white/10 text-xs text-white"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published Only</option>
              <option value="unpublished">Unpublished Only</option>
            </select>
          </div>
        </div>

        {filteredPosts.length === 0 ? (
          <p className="text-sm text-[#B9B0C5]">No pictures match this view yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPosts.map((p) => {
              const isPublished = p.status !== 'unpublished';
              return (
                <div
                  key={p.postId}
                  className="rounded-xl bg-[#100D16] border border-white/10 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <img
                      src={p.imageUrl}
                      alt={p.title || p.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover"
                    />
                    <div className="p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-white truncate">
                          {p.title || p.userName}
                        </p>
                        <span
                          className={`text-[10px] font-mono font-bold shrink-0 ${
                            isPublished ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {isPublished ? 'PUBLISHED' : 'HIDDEN'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#FF3D8D] truncate">
                        {p.category || 'Featured'} ·{' '}
                        {[p.city, p.country].filter(Boolean).join(', ') || 'Worldwide'}
                      </p>
                      {p.caption && (
                        <p className="text-xs text-[#B9B0C5] line-clamp-2">{p.caption}</p>
                      )}
                    </div>
                  </div>

                  <div className="p-3 border-t border-white/10 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTogglePublish(p)}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 ${
                        isPublished
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {isPublished ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Unpublish</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Publish</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartEdit(p)}
                      className="py-1.5 px-2.5 rounded-lg bg-[#271F36] text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    {confirmDeleteId === p.postId ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeletePost(p.postId)}
                          className="py-1.5 px-2.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="py-1.5 px-2 rounded-lg bg-white/10 text-[#B9B0C5] text-xs"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(p.postId)}
                        aria-label="Delete picture"
                        className="py-1.5 px-2.5 rounded-lg bg-rose-500/20 text-rose-300 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
