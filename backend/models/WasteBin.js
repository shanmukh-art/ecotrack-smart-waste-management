const mongoose = require('mongoose');
const { WASTE_CATEGORIES } = require('./WasteRequest');

const BIN_STATUSES = ['Normal', 'Moderate', 'Almost Full', 'Full', 'Overflowing'];

const computeBinStatus = (fillPercentage) => {
  const pct = Number(fillPercentage);
  if (pct >= 95) return 'Overflowing';
  if (pct >= 85) return 'Full';
  if (pct >= 70) return 'Almost Full';
  if (pct >= 50) return 'Moderate';
  return 'Normal';
};

const wasteBinSchema = new mongoose.Schema(
  {
    binId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    binCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    locationName: {
      type: String,
      required: [true, 'Location name is required'],
      trim: true,
    },
    area: {
      type: String,
      required: [true, 'Area is required'],
      trim: true,
      index: true,
    },
    address: {
      type: String,
      trim: true,
      default: '',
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
    capacity: {
      type: Number,
      required: [true, 'Bin capacity is required'],
      min: [10, 'Capacity must be at least 10 kg'],
    },
    currentFillPercentage: {
      type: Number,
      required: true,
      min: [0, 'Fill percentage cannot be negative'],
      max: [100, 'Fill percentage cannot exceed 100'],
      default: 0,
    },
    wasteCategory: {
      type: String,
      required: [true, 'Waste category is required'],
      enum: WASTE_CATEGORIES,
      default: 'General',
      index: true,
    },
    status: {
      type: String,
      enum: BIN_STATUSES,
      default: 'Normal',
      index: true,
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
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

wasteBinSchema.index({ area: 1, status: 1 });
wasteBinSchema.index({ currentFillPercentage: -1 });

wasteBinSchema.pre('save', function syncBinStatus(next) {
  this.status = computeBinStatus(this.currentFillPercentage);
  if (this.isModified('currentFillPercentage') || this.isNew) {
    this.lastUpdated = this.lastUpdated || new Date();
  }
  next();
});

module.exports = mongoose.model('WasteBin', wasteBinSchema);
module.exports.BIN_STATUSES = BIN_STATUSES;
module.exports.computeBinStatus = computeBinStatus;
