import { useState } from 'react';
import { FiMail, FiMapPin, FiPhone, FiSend } from 'react-icons/fi';
import { useToast } from '../../hooks/useToast';

const ContactPage = () => {
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sent, setSent] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSent(true);
    showToast('Inquiry recorded! Our municipal support desk will respond shortly.', 'success');
    setForm({ name: '', email: '', subject: '', message: '' });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid md:grid-cols-5 gap-8">
      <div className="md:col-span-2 space-y-5">
        <h1 className="text-3xl font-extrabold text-gray-900 font-display">Contact EcoTrack</h1>
        <p className="text-sm text-gray-600 leading-relaxed">
          Have questions about municipal waste pickup zones, smart-bin deployment, or commercial
          e-waste recycling? Reach out to the EcoTrack Operations Center.
        </p>

        <div className="space-y-3 pt-2 text-sm text-gray-700">
          <div className="flex items-center gap-3">
            <FiMapPin className="h-5 w-5 text-emerald-700 shrink-0" />
            <span>190, Labbipet, Vijayawada, Andhra Pradesh</span>
          </div>
          <div className="flex items-center gap-3">
            <FiMail className="h-5 w-5 text-emerald-700 shrink-0" />
            <span>support@ecotrack.example.com</span>
          </div>
          <div className="flex items-center gap-3">
            <FiPhone className="h-5 w-5 text-emerald-700 shrink-0" />
            <span>+91-866-000-0100 (Helpline)</span>
          </div>
        </div>
      </div>

      <div className="md:col-span-3 bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-sm">
        {sent && (
          <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
            Thank you for reaching out. Your message has been logged.
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                Name
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
              Subject
            </label>
            <input
              type="text"
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
              Message
            </label>
            <textarea
              rows={4}
              required
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold transition-colors"
          >
            <FiSend className="h-4 w-4" /> Send Message
          </button>
        </form>
      </div>
    </div>
  );
};

export default ContactPage;
