export const WASTE_CATEGORIES = [
  'Organic',
  'Plastic',
  'Paper',
  'E-waste',
  'Hazardous',
  'General',
];

export const REQUEST_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export const REQUEST_STATUSES = [
  'Pending',
  'Assigned',
  'Accepted',
  'In Progress',
  'Completed',
  'Cancelled',
  'Rejected',
];

export const DISPOSAL_METHODS = [
  'Recycling',
  'Composting',
  'Authorized Treatment',
  'Landfill',
];

export const BIN_STATUSES = ['Normal', 'Moderate', 'Almost Full', 'Full', 'Overflowing'];

export const VIJAYAWADA_AREAS = [
  { name: 'Labbipet', lat: 16.5062, lng: 80.6416 },
  { name: 'Benz Circle', lat: 16.5059, lng: 80.6479 },
  { name: 'Moghalrajpuram', lat: 16.5094, lng: 80.6401 },
  { name: 'Governorpet', lat: 16.5194, lng: 80.6303 },
  { name: 'Suryaraopet', lat: 16.5131, lng: 80.6358 },
  { name: 'Patamata', lat: 16.5005, lng: 80.6664 },
  { name: 'Gunadala', lat: 16.5299, lng: 80.6501 },
  { name: 'Bhavanipuram', lat: 16.5345, lng: 80.6119 },
  { name: 'Auto Nagar', lat: 16.4775, lng: 80.6897 },
  { name: 'Kanuru', lat: 16.4741, lng: 80.6899 },
  { name: 'Poranki', lat: 16.4539, lng: 80.7099 },
  { name: 'Penamaluru', lat: 16.4847, lng: 80.7151 },
];

export const STATUS_COLORS = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Assigned: 'bg-blue-50 text-blue-700 border-blue-200',
  Accepted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'In Progress': 'bg-cyan-50 text-cyan-700 border-cyan-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-gray-100 text-gray-600 border-gray-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Moderate: 'bg-teal-50 text-teal-700 border-teal-200',
  'Almost Full': 'bg-amber-50 text-amber-700 border-amber-200',
  Full: 'bg-orange-50 text-orange-700 border-orange-200',
  Overflowing: 'bg-red-50 text-red-700 border-red-200',
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Busy: 'bg-amber-50 text-amber-700 border-amber-200',
  'Off Duty': 'bg-gray-100 text-gray-600 border-gray-200',
  Low: 'bg-slate-100 text-slate-700 border-slate-200',
  Medium: 'bg-sky-50 text-sky-700 border-sky-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Urgent: 'bg-red-50 text-red-700 border-red-200',
};
