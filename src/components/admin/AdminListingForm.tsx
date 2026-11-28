import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { ImageUploader } from '../ImageUploader';
import { ALL_COUNTRIES, getCitiesForRegion, getRegionsForCountry } from '../../data/locations';
import { OperationType, db, handleFirestoreError } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import type { AvailabilityListing, ListingStatus } from '../../types';

interface AdminListingFormProps {
  editingListing?: AvailabilityListing | null;
  onSaved: () => void;
  onCancel?: () => void;
}

export function AdminListingForm({
  editingListing = null,
  onSaved,
  onCancel,
}: AdminListingFormProps) {
  const { firebaseUser } = useAuth();
  const [title, setTitle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [age, setAge] = useState('24');
  const [gender, setGender] = useState('Woman');
  const [country, setCountry] = useState(ALL_COUNTRIES[0]);
  const [region, setRegion] = useState('');
  const [city, setCity] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [additionalImages, setAdditionalImages] = useState<string[]>([]);
  const [status, setStatus] = useState<ListingStatus>('available');
  const [contactType, setContactType] = useState('Click CHAT WITH ADMIN for private introduction');
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const availableRegions = getRegionsForCountry(country);
  const availableCities = getCitiesForRegion(country, region);

  useEffect(() => {
    if (editingListing) {
      setTitle(editingListing.title);
      setDisplayName(editingListing.displayName);
      setAge(String(editingListing.age));
      setGender(editingListing.gender);
      setCountry(editingListing.country);
      setRegion(editingListing.region);
      setCity(editingListing.city);
      setDescription(editingListing.description);
      setImageUrl(editingListing.imageUrl);
      setAdditionalImages(editingListing.additionalImages || []);
      setStatus(editingListing.status);
      setContactType(editingListing.contactType);
      setConsentConfirmed(editingListing.consentConfirmed);
    } else {
      const defRegion = getRegionsForCountry(ALL_COUNTRIES[0])[0] || '';
      const defCity = getCitiesForRegion(ALL_COUNTRIES[0], defRegion)[0] || '';
      setRegion(defRegion);
      setCity(defCity);
    }
  }, [editingListing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setError(null);
    setSuccess(null);

    const numAge = Number(age);
    if (!Number.isFinite(numAge) || numAge < 18 || numAge > 110) {
      setError('Featured adult must be 18 years or older.');
      return;
    }
    if (!imageUrl) {
      setError('Please upload a primary profile picture via ImageKit.');
      return;
    }
    if (!consentConfirmed) {
      setError('Explicit adult consent confirmation is mandatory before publishing.');
      return;
    }

    setSaving(true);
    const listingId =
      editingListing?.listingId ||
      `lst_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const payload = {
      listingId,
      title: title.trim().slice(0, 140),
      displayName: displayName.trim().slice(0, 80),
      age: Math.floor(numAge),
      gender: gender.trim().slice(0, 40),
      country: country.trim().slice(0, 80),
      region: (region || availableRegions[0] || country).trim().slice(0, 80),
      city: (city || availableCities[0] || country).trim().slice(0, 80),
      description: description.trim().slice(0, 1500),
      imageUrl,
      additionalImages: additionalImages.slice(0, 6),
      contactType: contactType.trim().slice(0, 200),
      consentConfirmed: true,
      status,
    };

    try {
      if (editingListing) {
        await updateDoc(doc(db, 'availabilityListings', listingId), {
          title: payload.title,
          displayName: payload.displayName,
          age: payload.age,
          gender: payload.gender,
          country: payload.country,
          region: payload.region,
          city: payload.city,
          description: payload.description,
          imageUrl: payload.imageUrl,
          additionalImages: payload.additionalImages,
          contactType: payload.contactType,
          consentConfirmed: payload.consentConfirmed,
          status: payload.status,
          updatedAt: serverTimestamp(),
        });
        setSuccess('Profile post updated successfully.');
      } else {
        await setDoc(doc(db, 'availabilityListings', listingId), {
          ...payload,
          adminId: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        setSuccess('Profile post published successfully.');
        setTitle('');
        setDisplayName('');
        setDescription('');
        setImageUrl('');
        setAdditionalImages([]);
        setConsentConfirmed(false);
      }

      onSaved();
    } catch (err) {
      setError('Failed to save profile post. Verify administrator authorization.');
      handleFirestoreError(err, OperationType.WRITE, `availabilityListings/${listingId}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold font-display text-white">
            {editingListing ? `Edit Profile: ${editingListing.displayName}` : 'Publish Available Person'}
          </h2>
          <p className="text-xs text-[#B9B0C5] mt-1">
            Only consenting adults (18+) who have explicitly agreed to appear may be published. Active posts appear on the public homepage immediately.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-white/5 text-xs font-semibold text-[#B9B0C5] hover:text-white"
          >
            Cancel Edit
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#B9B0C5] mb-1">
            Display Name or Nickname
          </label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Sophia"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF3D8D]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#B9B0C5] mb-1">
            Headline / Availability Summary
          </label>
          <input
            type="text"
            required
            minLength={3}
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Weekend Coffee & Social Meetup in London"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF3D8D]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#B9B0C5] mb-1">Age (18+ Only)</label>
          <input
            type="number"
            min={18}
            max={110}
            required
            value={age}
            onChange={(e) => setAge(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#B9B0C5] mb-1">Gender</label>
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white"
          >
            <option value="Woman">Woman</option>
            <option value="Man">Man</option>
            <option value="Non-binary">Non-binary</option>
            <option value="Couple">Couple</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#B9B0C5] mb-1">
            Availability Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ListingStatus)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white"
          >
            <option value="available">Available Now (Active)</option>
            <option value="busy">Limited Availability (Active)</option>
            <option value="suspended">Deactivated (Hidden)</option>
            <option value="expired">Expired (Hidden)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white"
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
            State / Region
          </label>
          <select
            value={region}
            onChange={(e) => {
              const nextR = e.target.value;
              setRegion(nextR);
              setCity(getCitiesForRegion(country, nextR)[0] || '');
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white"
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
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white"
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
          Short Description (10–1500 chars)
        </label>
        <textarea
          rows={3}
          required
          minLength={10}
          maxLength={1500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe availability, interests, and meetup preferences without exposing private phone numbers or addresses..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF3D8D]"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[#B9B0C5] mb-1">
          Contact Instructions (Displayed on card; private messages route to Admin Inbox)
        </label>
        <input
          type="text"
          required
          maxLength={200}
          value={contactType}
          onChange={(e) => setContactType(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-4 rounded-xl bg-[#100D16] border border-white/10">
        <div>
          <label className="block text-xs font-medium text-white mb-2">
            Primary Profile Picture (ImageKit)
          </label>
          <ImageUploader
            label="Upload Primary Photo"
            folder="/availability-listings"
            currentUrl={imageUrl}
            onUploaded={setImageUrl}
          />
        </div>

        <div className="space-y-3">
          <label className="block text-xs font-medium text-white">
            Additional Pictures ({additionalImages.length}/6)
          </label>
          {additionalImages.length < 6 && (
            <ImageUploader
              label="Add Extra Photo"
              folder="/availability-listings"
              compact
              onUploaded={(url) =>
                setAdditionalImages((prev) => (prev.length < 6 ? [...prev, url] : prev))
              }
            />
          )}
          {additionalImages.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {additionalImages.map((url, idx) => (
                <div key={`${url}_${idx}`} className="relative group">
                  <img
                    src={url}
                    alt={`Additional ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-lg object-cover border border-white/10"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setAdditionalImages((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove photo"
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#100D16] border border-white/10 cursor-pointer">
        <input
          type="checkbox"
          checked={consentConfirmed}
          onChange={(e) => setConsentConfirmed(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-[#FF3D8D]"
        />
        <span className="text-xs text-white leading-relaxed">
          I confirm this person is a consenting adult (18+) who has explicitly agreed to have their profile and pictures published on this website.
        </span>
      </label>

      {error && <p className="text-xs text-rose-400">{error}</p>}
      {success && (
        <p className="flex items-center gap-1.5 text-xs text-emerald-400">
          <CheckCircle2 className="w-4 h-4" />
          <span>{success}</span>
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-sm font-bold disabled:opacity-50"
      >
        <Plus className="w-4 h-4" />
        <span>
          {saving
            ? 'Saving...'
            : editingListing
              ? 'Save Profile Changes'
              : 'Publish Profile'}
        </span>
      </button>
    </form>
  );
}
