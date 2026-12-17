import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiBookmark, FiCrosshair, FiMapPin, FiRadio, FiRotateCcw, FiSend, FiUpload } from 'react-icons/fi';
import { requestService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';
import { REQUEST_PRIORITIES, VIJAYAWADA_AREAS, WASTE_CATEGORIES } from '../../utils/constants';
import SmartBinMap from '../../components/SmartBinMap';
import AreaInput from '../../components/AreaInput';

const SubmitRequest = () => {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const initialPreset =
    VIJAYAWADA_AREAS.find((a) => a.name === user?.area) || VIJAYAWADA_AREAS[0];

  const [form, setForm] = useState({
    wasteCategory: 'Plastic',
    description: '',
    address: user?.address || '',
    area: user?.area || initialPreset.name,
    latitude: initialPreset.lat,
    longitude: initialPreset.lng,
    priority: 'Medium',
  });
  const [saveAsDefault, setSaveAsDefault] = useState(false);
  const [savingDefault, setSavingDefault] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [watchingGps, setWatchingGps] = useState(false);
  const [gpsMeta, setGpsMeta] = useState({
    source: 'Area Preset',
    accuracyMeters: null,
    pinnedAt: null,
  });
  const watchIdRef = useRef(null);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const applyGpsPosition = (pos) => {
    const lat = Number(pos.coords.latitude.toFixed(6));
    const lng = Number(pos.coords.longitude.toFixed(6));
    const accuracy = pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null;
    const nowIso = new Date().toISOString();

    setForm((prev) => ({
      ...prev,
      latitude: lat,
      longitude: lng,
    }));
    setGpsMeta({
      source: 'Live GPS',
      accuracyMeters: accuracy,
      pinnedAt: nowIso,
    });
  };

  const handlePinLiveGps = () => {
    if (!navigator.geolocation) {
      showToast('Browser Geolocation is not supported. Click the map to pin.', 'error');
      return;
    }
    setGpsLoading(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        applyGpsPosition(pos);
        setGpsLoading(false);
        showToast('Live GPS coordinates pinned with timestamp!', 'success');
      },
      (geoErr) => {
        setGpsLoading(false);
        showToast(geoErr.message || 'Unable to read GPS location. Click the map to pin.', 'error');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleToggleWatchGps = () => {
    if (!navigator.geolocation) {
      showToast('Browser Geolocation is not supported.', 'error');
      return;
    }
    if (watchingGps) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setWatchingGps(false);
      showToast('Stopped continuous live GPS tracking.', 'info');
      return;
    }
    setWatchingGps(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => applyGpsPosition(pos),
      (geoErr) => {
        setWatchingGps(false);
        showToast(geoErr.message || 'GPS watch stopped due to permission or signal error.', 'error');
      },
      { enableHighAccuracy: true, maximumAge: 3000 }
    );
    showToast('Live GPS continuous pin tracking enabled.', 'success');
  };

  const handleAreaChange = (areaName, preset) => {
    setForm((prev) => ({
      ...prev,
      area: areaName,
      ...(preset ? { latitude: preset.lat, longitude: preset.lng } : {}),
    }));
    if (preset) {
      setGpsMeta({ source: 'Area Preset', accuracyMeters: null, pinnedAt: null });
    }
  };

  const handleUseDefaultAddress = () => {
    if (!user?.address && !user?.area) {
      showToast('No saved default address found on your profile yet.', 'info');
      return;
    }
    const preset = VIJAYAWADA_AREAS.find((a) => a.name === user?.area);
    setForm((prev) => ({
      ...prev,
      address: user?.address || prev.address,
      area: user?.area || prev.area,
      ...(preset ? { latitude: preset.lat, longitude: preset.lng } : {}),
    }));
    showToast('Loaded your saved default address & locality.', 'success');
  };

  const handleSaveDefaultNow = async () => {
    if (!form.address.trim() || !form.area.trim()) {
      showToast('Enter both Area / Locality and Pickup Address first.', 'error');
      return;
    }
    setSavingDefault(true);
    try {
      await updateProfile({
        address: form.address.trim(),
        area: form.area.trim(),
      });
      showToast('Saved as your default address & locality!', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingDefault(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be 5 MB or less.');
      return;
    }
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const lat = Number(form.latitude);
    const lng = Number(form.longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setError('Latitude must be between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setError('Longitude must be between -180 and 180.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('wasteCategory', form.wasteCategory);
      fd.append('description', form.description);
      fd.append('address', form.address);
      fd.append('area', form.area);
      fd.append('latitude', String(lat));
      fd.append('longitude', String(lng));
      fd.append('priority', form.priority);
      fd.append('locationSource', gpsMeta.source);
      if (gpsMeta.accuracyMeters !== null) {
        fd.append('gpsAccuracyMeters', String(gpsMeta.accuracyMeters));
      }
      if (gpsMeta.pinnedAt) {
        fd.append('gpsPinnedAt', gpsMeta.pinnedAt);
      }
      if (imageFile) fd.append('image', imageFile);

      const res = await requestService.create(fd);
      if (saveAsDefault && form.address.trim() && form.area.trim()) {
        try {
          await updateProfile({
            address: form.address.trim(),
            area: form.area.trim(),
          });
        } catch {
          // Non-fatal if profile default update fails after request creation
        }
      }
      showToast(`Request ${res.data.requestId} submitted!`, 'success');
      navigate(`/citizen/requests/${res.data._id}`);
    } catch (err) {
      const msg = extractErrorMessage(err);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-gray-900 font-display">
          Submit Waste Pickup Request
        </h2>
        <p className="text-sm text-gray-500">
          Report waste for municipal collection and pinpoint the exact coordinates on the map
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-3 bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm space-y-4"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                Waste Category *
              </label>
              <select
                value={form.wasteCategory}
                onChange={(e) => setForm({ ...form, wasteCategory: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
              >
                {WASTE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                Priority *
              </label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
              >
                {REQUEST_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
              Waste Description *
            </label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the waste type, approximate volume, and access instructions..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                Area / Locality *
              </label>
              <AreaInput
                required
                value={form.area}
                onChange={handleAreaChange}
                placeholder="Type your area / locality"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600">
                  Pickup Address *
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUseDefaultAddress}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                  >
                    <FiRotateCcw className="h-3 w-3" /> Use Default
                  </button>
                  <button
                    type="button"
                    disabled={savingDefault}
                    onClick={handleSaveDefaultNow}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14532D] hover:underline disabled:opacity-50"
                  >
                    <FiBookmark className="h-3 w-3" />
                    {savingDefault ? 'Saving...' : 'Save Default'}
                  </button>
                </div>
              </div>
              <input
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Door no, street, landmark"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAsDefault}
                  onChange={(e) => setSaveAsDefault(e.target.checked)}
                  className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                />
                Update this address &amp; locality as my profile default on submit
              </label>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                Latitude *
              </label>
              <input
                type="number"
                step="0.000001"
                required
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                Longitude *
              </label>
              <input
                type="number"
                step="0.000001"
                required
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
          </div>

          {/* Live GPS Pin + Timestamp Bar Above Photograph */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FiCrosshair className="h-4 w-4 text-emerald-700" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#14532D]">
                  Live GPS Pin &amp; Capture Timestamp
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePinLiveGps}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-60 transition-colors"
                >
                  <FiCrosshair className={`h-3.5 w-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
                  {gpsLoading ? 'Locating...' : 'Pin My Live GPS'}
                </button>
                <button
                  type="button"
                  onClick={handleToggleWatchGps}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    watchingGps
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-emerald-400'
                  }`}
                >
                  <FiRadio className={`h-3.5 w-3.5 ${watchingGps ? 'animate-pulse' : ''}`} />
                  {watchingGps ? 'Live GPS On' : 'Watch Live GPS'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950 bg-white/80 rounded-lg px-3 py-2 border border-emerald-100">
              <span>
                <strong>Source:</strong> {gpsMeta.source} •{' '}
                <span className="font-mono">
                  {Number(form.latitude).toFixed(5)}, {Number(form.longitude).toFixed(5)}
                </span>
                {gpsMeta.accuracyMeters ? ` (±${gpsMeta.accuracyMeters}m)` : ''}
              </span>
              <span className="font-mono text-[11px] text-emerald-800">
                {gpsMeta.pinnedAt
                  ? `Pinned: ${new Date(gpsMeta.pinnedAt).toLocaleString()}`
                  : 'Click map or press Pin My Live GPS'}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
              Waste Photograph (Optional, max 5 MB)
            </label>
            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-gray-300 rounded-xl p-4 cursor-pointer hover:border-emerald-500 hover:bg-emerald-50/40 transition-colors">
              <FiUpload className="h-5 w-5 text-emerald-700" />
              <span className="text-sm text-gray-600">
                {imageFile ? imageFile.name : 'Click to upload JPEG, PNG, or WEBP'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Waste preview"
                className="mt-3 h-36 w-auto rounded-xl border border-gray-200 object-cover"
              />
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white font-semibold text-sm shadow-sm disabled:opacity-60 transition-colors"
          >
            <FiSend className="h-4 w-4" />
            {submitting ? 'Submitting Request...' : 'Submit Waste Request'}
          </button>
        </form>

        <div className="lg:col-span-2 space-y-3">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-900 flex items-start gap-2.5">
            <FiMapPin className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
            <span>
              <strong>Interactive Pin Selection:</strong> Click anywhere on the map to set exact
              pickup coordinates, or choose your locality to auto-center.
            </span>
          </div>
          <SmartBinMap
            height="430px"
            center={[Number(form.latitude), Number(form.longitude)]}
            selectedPoint={{
              latitude: form.latitude,
              longitude: form.longitude,
              accuracyMeters: gpsMeta.accuracyMeters,
              pinnedAt: gpsMeta.pinnedAt,
              source: gpsMeta.source,
            }}
            onSelectLocation={({ latitude, longitude }) => {
              setForm((prev) => ({ ...prev, latitude, longitude }));
              setGpsMeta({
                source: 'Map Click',
                accuracyMeters: null,
                pinnedAt: new Date().toISOString(),
              });
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default SubmitRequest;
