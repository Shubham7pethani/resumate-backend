import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  clerkId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  githubConnected: boolean;
  linkedinConnected: boolean;
  githubToken?: string;
  linkedinToken?: string;
  githubUsername?: string;
  linkedinId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema: Schema = new Schema({
  clerkId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  firstName: {
    type: String,
    trim: true
  },
  lastName: {
    type: String,
    trim: true
  },
  githubConnected: {
    type: Boolean,
    default: false
  },
  linkedinConnected: {
    type: Boolean,
    default: false
  },
  githubToken: {
    type: String,
    select: false // Don't include in queries by default for security
  },
  linkedinToken: {
    type: String,
    select: false // Don't include in queries by default for security
  },
  githubUsername: {
    type: String,
    trim: true
  },
  linkedinId: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

// Index for faster queries
UserSchema.index({ clerkId: 1 });
UserSchema.index({ email: 1 });

export default mongoose.model<IUser>('User', UserSchema);