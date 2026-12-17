const mongoose = require('mongoose');

const WASTE_CATEGORIES = ['Organic', 'Plastic', 'Paper', 'E-waste', 'Hazardous', 'General'];
const REQUEST_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const REQUEST_STATUSES = [
  'Pending',
  'Assigned',
  'Accepted',
  'In Progress',
  'Completed',
  'Cancelled',
  'Rejected',
];

const wasteRequestSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    citizenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    wasteCategory: {
      type: String,
      required: [true, 'Waste category is required'],
      enum: WASTE_CATEGORIES,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    imageUrl: {
      type: String,
      default: '',
    },
    address: {
      type: String,
      required: [true, 'Pickup address is required'],
      trim: true,
    },
    area: {
      type: String,
      required: [true, 'Area is required'],
      trim: true,
      index: true,
    },
    latitude: {
      type: Number,
      required: [true, 'Latitude is required'],
      min: [-90, 'Latitude must be >= -90'],
      max: [90, 'Latitude must be <= 90'],
    },
    longitude: {
      type: Number,
      required: [true, 'Longitude is required'],
      min: [-180, 'Longitude must be >= -180'],
      max: [180, 'Longitude must be <= 180'],
    },
    priority: {
      type: String,
      enum: REQUEST_PRIORITIES,
      default: 'Medium',
      index: true,
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'Pending',
      index: true,
    },
    scheduledDate: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    locationSource: {
      type: String,
      enum: ['Live GPS', 'Map Click', 'Area Preset', 'Manual'],
      default: 'Area Preset',
    },
    gpsAccuracyMeters: {
      type: Number,
      min: 0,
      default: null,
    },
    gpsPinnedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

wasteRequestSchema.index({ citizenId: 1, status: 1, createdAt: -1 });
wasteRequestSchema.index({ area: 1, status: 1 });
wasteRequestSchema.index({ wasteCategory: 1, priority: 1, status: 1 });

module.exports = mongoose.model('WasteRequest', wasteRequestSchema);
module.exports.WASTE_CATEGORIES = WASTE_CATEGORIES;
module.exports.REQUEST_PRIORITIES = REQUEST_PRIORITIES;
module.exports.REQUEST_STATUSES = REQUEST_STATUSES;
