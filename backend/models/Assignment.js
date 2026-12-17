const mongoose = require('mongoose');

const ASSIGNMENT_STATUSES = ['Assigned', 'Accepted', 'In Progress', 'Completed', 'Cancelled'];

const assignmentSchema = new mongoose.Schema(
  {
    assignmentId: {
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
      index: true,
    },
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Worker',
      required: true,
      index: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedDate: {
      type: Date,
      default: Date.now,
    },
    scheduledDate: {
      type: Date,
      required: [true, 'Scheduled pickup date is required'],
    },
    status: {
      type: String,
      enum: ASSIGNMENT_STATUSES,
      default: 'Assigned',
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

assignmentSchema.index({ workerId: 1, status: 1, scheduledDate: 1 });
assignmentSchema.index({ requestId: 1, status: 1 });

module.exports = mongoose.model('Assignment', assignmentSchema);
module.exports.ASSIGNMENT_STATUSES = ASSIGNMENT_STATUSES;
