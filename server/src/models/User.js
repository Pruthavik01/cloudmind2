// server/src/models/User.js
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const SALT_ROUNDS = 10;

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password_hash: { type: String, required: true },
  role: { type: String, enum: ['admin','user'], default: 'admin' },
  created_at: { type: Date, default: Date.now }
});

// Virtual for setting password
UserSchema.virtual('password').set(function(password) {
  this._plainPassword = password;
});

// Pre-save hook to hash password if provided
UserSchema.pre('save', async function(next) {
  if (this.isModified('_plainPassword') && this._plainPassword) {
    this.password_hash = await bcrypt.hash(this._plainPassword, SALT_ROUNDS);
  }
  next();
});

UserSchema.methods.verifyPassword = async function(password) {
  return bcrypt.compare(password, this.password_hash);
};

export default mongoose.model('User', UserSchema);
