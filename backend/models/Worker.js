const mongoose = require('mongoose');

const workerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    workerId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    employeeCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    assignedArea: {
      type: String,
      required: [true, 'Assigned area is required'],
      trim: true,
      index: true,
    },
    vehicleNumber: {
      type: String,
      trim: true,
      default: '',
    },
    vehicleType: {
      type: String,
      enum: ['Three-wheeler', 'Van', 'Truck', 'Compact', 'Other'],
      default: 'Van',
    },
    availability: {
      type: String,
      enum: ['Available', 'Busy', 'Off Duty'],
      default: 'Available',
      index: true,
    },
    dailyCapacityKg: {
      type: Number,
      default: 250,
      min: [1, 'Daily capacity must be positive'],
    },
    contactNumber: {
      type: String,
      trim: true,
      default: '',
    },
    totalAssignments: {
      type: Number,
      default: 0,
      min: 0,
    },
    completedAssignments: {
      type: Number,
      default: 0,
      min: 0,
    },
    joiningDate: {
      type: Date,
      default: Date.now,
    },
    currentLocation: {
      latitude: { type: Number, min: -90, max: 90, default: null },
      longitude: { type: Number, min: -180, max: 180, default: null },
      accuracyMeters: { type: Number, min: 0, default: null },
      speedKmh: { type: Number, min: 0, default: 0 },
      updatedAt: { type: Date, default: null },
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

workerSchema.index({ assignedArea: 1, availability: 1 });

module.exports = mongoose.model('Worker', workerSchema);
