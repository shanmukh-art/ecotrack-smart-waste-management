import { Link } from 'react-router-dom';
import {
  FiArrowRight,
  FiBarChart2,
  FiCheckCircle,
  FiMapPin,
  FiShield,
  FiTruck,
  FiUsers,
} from 'react-icons/fi';
import { FaLeaf, FaRecycle } from 'react-icons/fa';

const LandingPage = () => {
  const features = [
    {
      icon: FiMapPin,
      title: 'Geotagged Waste Reporting',
      desc: 'Citizens pinpoint exact pickup locations on interactive OpenStreetMap views with waste category, priority, and photo evidence.',
    },
    {
      icon: FiTruck,
      title: 'Smart Dispatch & Tracking',
      desc: 'Administrators assign area workers atomically while citizens track real-time collection progress from Pending to Completed.',
    },
    {
      icon: FaRecycle,
      title: 'Simulated Smart-Bin Telemetry',
      desc: 'Monitor 150+ urban bins across five fill thresholds with automated overflow alerts and sensor-tick simulation.',
    },
    {
      icon: FiBarChart2,
      title: 'Live Operational Analytics',
      desc: 'MongoDB-aggregated Recharts visualizations reveal waste weight by category, monthly trends, and worker completion rates.',
    },
  ];

  const steps = [
    { step: '01', title: 'Citizen Submits Request', desc: 'Select category, drop pin on map, upload waste photo, and receive a unique REQ ID.' },
    { step: '02', title: 'Admin Assigns Worker', desc: 'Review priority requests, match available area workers, and schedule pickup dates.' },
    { step: '03', title: 'Worker Collects & Logs', desc: 'Accept task, navigate to pickup coordinates, record collected weight (kg), and upload proof.' },
    { step: '04', title: 'Analytics & Alerts Update', desc: 'Citizen receives completion notice while municipal dashboards update live.' },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#052e16] via-[#14532D] to-[#065f46] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold mb-5">
              <FaLeaf className="h-3.5 w-3.5 text-emerald-300" />
              Urban Municipal Sustainability Platform
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight font-display">
              Smarter Waste Collection.
              <span className="block text-emerald-300">Cleaner Cities. Greener Future.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-emerald-100/90 max-w-xl leading-relaxed">
              EcoTrack connects citizens, municipal dispatchers, and field collection crews on one
              unified MERN platform—combining interactive smart-bin maps, atomic task workflows,
              and live operational analytics.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052e16] font-bold text-sm shadow-lg transition-colors"
              >
                Report Waste Now <FiArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm transition-colors"
              >
                Portal Sign In
              </Link>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <span className="text-sm font-bold text-emerald-200">City Operations Snapshot</span>
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" /> Live MongoDB Sync
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white/10 rounded-xl p-4">
                <p className="text-xs text-emerald-200">Role Portals</p>
                <p className="text-2xl font-bold mt-1">3 Roles</p>
                <p className="text-[11px] text-emerald-100/80 mt-0.5">Citizen • Admin • Worker</p>
              </div>
              <div className="bg-white/10 rounded-xl p-4">
                <p className="text-xs text-emerald-200">Waste Streams</p>
                <p className="text-2xl font-bold mt-1">6 Types</p>
                <p className="text-[11px] text-emerald-100/80 mt-0.5">Organic to E-waste</p>
              </div>
              <div className="bg-white/10 rounded-xl p-4">
                <p className="text-xs text-emerald-200">Geospatial View</p>
                <p className="text-2xl font-bold mt-1">Leaflet</p>
                <p className="text-[11px] text-emerald-100/80 mt-0.5">OpenStreetMap Markers</p>
              </div>
              <div className="bg-white/10 rounded-xl p-4">
                <p className="text-xs text-emerald-200">Bin Telemetry</p>
                <p className="text-2xl font-bold mt-1">5 Tiers</p>
                <p className="text-[11px] text-emerald-100/80 mt-0.5">Normal to Overflowing</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl font-extrabold text-gray-900 font-display">
            Built for Modern Municipal Waste Operations
          </h2>
          <p className="mt-3 text-gray-600 text-sm sm:text-base">
            Every workflow is backed by validated REST APIs, MongoDB aggregations, and role-based security.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-gray-900 text-base">{item.title}</h3>
                <p className="mt-2 text-sm text-gray-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Workflow */}
      <section className="bg-white border-y border-gray-200/80 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-extrabold text-gray-900 font-display">
              Closed-Loop Collection Workflow
            </h2>
            <p className="mt-2 text-gray-600 text-sm sm:text-base">
              Strict status transitions ensure full accountability from pickup request to disposal.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((s) => (
              <div key={s.step} className="rounded-2xl bg-[#F8FAF9] border border-gray-200 p-5">
                <span className="text-xs font-extrabold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">
                  STEP {s.step}
                </span>
                <h3 className="mt-3 font-bold text-gray-900">{s.title}</h3>
                <p className="mt-1.5 text-sm text-gray-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Role Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              icon: FiUsers,
              role: 'Citizens',
              points: ['Submit geotagged pickup requests', 'Upload waste photos', 'Track status & receive alerts'],
            },
            {
              icon: FiShield,
              role: 'Administrators',
              points: ['Dispatch workers & schedule pickups', 'Monitor smart-bin fill levels', 'Analyze category & area metrics'],
            },
            {
              icon: FiCheckCircle,
              role: 'Field Workers',
              points: ['Accept & start assigned tasks', 'View pickup map coordinates', 'Log collected weight & disposal'],
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.role} className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-10 w-10 rounded-xl bg-[#14532D] text-white flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900">{card.role}</h3>
                </div>
                <ul className="space-y-2 text-sm text-gray-600">
                  {card.points.map((pt) => (
                    <li key={pt} className="flex items-center gap-2">
                      <FiCheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
