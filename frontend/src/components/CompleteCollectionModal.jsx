import { useEffect, useState } from 'react';
import { FiCheckCircle, FiUpload } from 'react-icons/fi';
import { binService, collectionService } from '../services';
import { extractErrorMessage } from '../services/api';
import { useToast } from '../hooks/useToast';
import { DISPOSAL_METHODS } from '../utils/constants';
import Modal from './Modal';

const CompleteCollectionModal = ({ isOpen, onClose, task, onCompleted }) => {
  const { showToast } = useToast();
  const [bins, setBins] = useState([]);
  const [form, setForm] = useState({
    collectedWeight: '',
    disposalMethod: 'Recycling',
    binId: '',
    remarks: '',
  });
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setForm({
      collectedWeight: '',
      disposalMethod: 'Recycling',
      binId: '',
      remarks: '',
    });
    setFile(null);
    binService
      .getAll({ page: 1, limit: 100 })
      .then((res) => setBins(res.data || []))
      .catch(() => {});
  }, [isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!task?.requestId?._id) return;

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('requestId', task.requestId._id);
      fd.append('collectedWeight', String(form.collectedWeight));
      fd.append('disposalMethod', form.disposalMethod);
      if (form.binId) fd.append('binId', form.binId);
      if (form.remarks) fd.append('remarks', form.remarks);
      if (file) fd.append('completionImage', file);

      const res = await collectionService.create(fd);
      showToast(`Collection ${res.data.collectionId} completed!`, 'success');
      onCompleted && onCompleted();
      onClose();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Complete Collection — ${task?.requestId?.requestId || ''}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900">
          <p className="font-bold">
            {task?.requestId?.wasteCategory} • {task?.requestId?.area}
          </p>
          <p className="mt-0.5">{task?.requestId?.address}</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
              Collected Weight (kg) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.1"
              required
              value={form.collectedWeight}
              onChange={(e) => setForm({ ...form, collectedWeight: e.target.value })}
              placeholder="e.g. 24.5"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
              Disposal Method *
            </label>
            <select
              value={form.disposalMethod}
              onChange={(e) => setForm({ ...form, disposalMethod: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm bg-white outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {DISPOSAL_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
            Destination Smart Bin (Optional)
          </label>
          <select
            value={form.binId}
            onChange={(e) => setForm({ ...form, binId: e.target.value })}
            className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm bg-white outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">No specific bin recorded</option>
            {bins.map((b) => (
              <option key={b._id} value={b._id}>
                {b.binCode} — {b.area} ({b.wasteCategory})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
            Completion Evidence Photo (Optional)
          </label>
          <label className="flex items-center justify-center gap-2 border-2 border-dashed border-gray-300 rounded-xl p-3 cursor-pointer hover:border-emerald-500 text-xs text-gray-600">
            <FiUpload className="h-4 w-4 text-emerald-700" />
            <span>{file ? file.name : 'Upload proof photo (JPEG/PNG/WEBP)'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
            Remarks
          </label>
          <textarea
            rows={2}
            value={form.remarks}
            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
            placeholder="Notes about collection..."
            className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            <FiCheckCircle className="h-4 w-4" />
            {submitting ? 'Completing...' : 'Log Collection'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default CompleteCollectionModal;
