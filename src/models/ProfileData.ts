import mongoose, { Schema, Document } from 'mongoose';

export interface IRepository {
  name: string;
  description?: string;
  language?: string;
  stars: number;
  forks: number;
  url: string;
  topics: string[];
}

export interface IGitHubData {
  username: string;
  repositories: IRepository[];
  languages: string[];
  contributions: number;
  bio?: string;
  followers: number;
  following: number;
  publicRepos: number;
}

export interface IExperience {
  title: string;
  company: string;
  location?: string;
  startDate: string;
  endDate?: string;
  description?: string;
  current: boolean;
}

export interface IEducation {
  school: string;
  degree: string;
  field?: string;
  startDate: string;
  endDate?: string;
  description?: string;
}

export interface ILinkedInData {
  id?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  headline?: string;
  summary?: string;
  experience: IExperience[];
  education: IEducation[];
  skills: string[];
  location?: string;
}

export interface IProfileData extends Document {
  userId: string;
  clerkId: string;
  github?: IGitHubData;
  linkedin?: ILinkedInData;
  processedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RepositorySchema = new Schema({
  name: { type: String, required: true },
  description: String,
  language: String,
  stars: { type: Number, default: 0 },
  forks: { type: Number, default: 0 },
  url: { type: String, required: true },
  topics: [String]
});

const GitHubDataSchema = new Schema({
  username: { type: String, required: true },
  repositories: [RepositorySchema],
  languages: [String],
  contributions: { type: Number, default: 0 },
  bio: String,
  followers: { type: Number, default: 0 },
  following: { type: Number, default: 0 },
  publicRepos: { type: Number, default: 0 }
});

const ExperienceSchema = new Schema({
  title: { type: String, required: true },
  company: { type: String, required: true },
  location: String,
  startDate: { type: String, required: true },
  endDate: String,
  description: String,
  current: { type: Boolean, default: false }
});

const EducationSchema = new Schema({
  school: { type: String, required: true },
  degree: { type: String, required: true },
  field: String,
  startDate: { type: String, required: true },
  endDate: String,
  description: String
});

const LinkedInDataSchema = new Schema({
  id: String,
  name: String,
  firstName: String,
  lastName: String,
  email: String,
  headline: String,
  summary: String,
  experience: [ExperienceSchema],
  education: [EducationSchema],
  skills: [String],
  location: String
});

const ProfileDataSchema: Schema = new Schema({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  clerkId: {
    type: String,
    required: true,
    index: true
  },
  github: GitHubDataSchema,
  linkedin: LinkedInDataSchema,
  processedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for faster queries
ProfileDataSchema.index({ clerkId: 1 });
ProfileDataSchema.index({ userId: 1 });

export default mongoose.model<IProfileData>('ProfileData', ProfileDataSchema);