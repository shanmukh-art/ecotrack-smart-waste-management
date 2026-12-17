import { FiCheckCircle, FiDatabase, FiLayers, FiShield } from 'react-icons/fi';

const AboutPage = () => (
  <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
    <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
      <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
        About EcoTrack
      </span>
      <h1 className="mt-2 text-3xl font-extrabold text-gray-900 font-display">
        Digitalizing Urban Waste Logistics with MERN
      </h1>
      <p className="mt-4 text-gray-600 leading-relaxed">
        EcoTrack is a full-stack Smart Waste Management System engineered for the Frigga Cloud
        Software Developer Internship Assessment. It bridges the operational gap between citizens,
        municipal administrators, and field collection workers with verifiable REST workflows,
        simulated smart-bin monitoring, geospatial OpenStreetMap visualizations, and live MongoDB
        analytics.
      </p>
    </div>

    <div className="grid sm:grid-cols-2 gap-6">
      {[
        {
          icon: FiLayers,
          title: 'Modular Architecture',
          desc: 'Clean separation across Mongoose models, Express controllers, service layers (atomic transactions & bin simulation), and React Context + Axios clients.',
        },
        {
          icon: FiDatabase,
          title: '7 Integrated Datasets',
          desc: 'Validated CSV ingestion across 1,940 synthetic operational records covering users, workers, smart bins, requests, assignments, collections, and notifications.',
        },
        {
          icon: FiShield,
          title: 'Security-First Design',
          desc: 'Bcrypt password hashing, JWT bearer auth, strict RBAC guards, rate-limited auth routes, Helmet headers, and placeholder-hash login prevention.',
        },
        {
          icon: FiCheckCircle,
          title: 'Atomic Workflows',
          desc: 'Worker assignment and collection completion update requests, assignments, worker stats, and user notifications atomically with standalone fallback.',
        },
      ].map((card) => {
        const Icon = card.icon;
        return (
          <div key={card.title} className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <Icon className="h-6 w-6 text-emerald-700 mb-3" />
            <h2 className="font-bold text-gray-900 text-lg">{card.title}</h2>
            <p className="mt-2 text-sm text-gray-600 leading-relaxed">{card.desc}</p>
          </div>
        );
      })}
    </div>
  </div>
);

export default AboutPage;
