const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const SYNTHETIC_PLACEHOLDER_HASH = '$2b$12$SYNTHETIC_DEMO_HASH_NOT_VALID_FOR_LOGIN';

const userSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
      index: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    area: {
      type: String,
      trim: true,
      default: 'Labbipet',
      index: true,
    },
    role: {
      type: String,
      enum: ['ADMIN', 'CITIZEN', 'WORKER'],
      default: 'CITIZEN',
      index: true,
    },
    profileImage: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isPlaceholderPassword: {
      type: Boolean,
      default: false,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.isPlaceholderPassword;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ area: 1, role: 1 });

userSchema.pre('save', async function hashPasswordIfNeeded(next) {
  if (!this.isModified('password')) return next();

  if (this.password === SYNTHETIC_PLACEHOLDER_HASH) {
    this.isPlaceholderPassword = true;
    return next();
  }

  // Avoid double-hashing if a valid bcrypt hash is supplied by seed script
  if (/^\$2[aby]\$\d{2}\$.{53}$/.test(this.password)) {
    this.isPlaceholderPassword = false;
    return next();
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  this.isPlaceholderPassword = false;
  return next();
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  if (!this.password || this.isPlaceholderPassword || this.password === SYNTHETIC_PLACEHOLDER_HASH) {
    return false;
  }
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
module.exports.SYNTHETIC_PLACEHOLDER_HASH = SYNTHETIC_PLACEHOLDER_HASH;
