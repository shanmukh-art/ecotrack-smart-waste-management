const mongoose = require('mongoose');
const { WASTE_CATEGORIES } = require('./WasteRequest');

const DISPOSAL_METHODS = ['Recycling', 'Composting', 'Authorized Treatment', 'Landfill'];

const collectionSchema = new mongoose.Schema(
  {
    collectionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WasteRequest',
      required: true,
      unique: true,
      index: true,
    },
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Worker',
      required: true,
      index: true,
    },
    binId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WasteBin',
      default: null,
      index: true,
    },
    wasteCategory: {
      type: String,
      required: true,
      enum: WASTE_CATEGORIES,
      index: true,
    },
    collectedWeight: {
      type: Number,
      required: [true, 'Collected weight (kg) is required'],
      min: [0.01, 'Collected weight must be greater than 0'],
    },
    disposalMethod: {
      type: String,
      enum: DISPOSAL_METHODS,
      default: 'Recycling',
    },
    completionImage: {
      type: String,
      default: '',
    },
    collectionDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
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

collectionSchema.index({ workerId: 1, collectionDate: -1 });
collectionSchema.index({ wasteCategory: 1, collectionDate: -1 });

module.exports = mongoose.model('Collection', collectionSchema);
module.exports.DISPOSAL_METHODS = DISPOSAL_METHODS;
