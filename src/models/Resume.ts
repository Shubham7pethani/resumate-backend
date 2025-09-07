import mongoose, { Schema, Document } from 'mongoose';

export interface IPersonalInfo {
  name: string;
  email: string;
  phone?: string;
  location?: string;
  website?: string;
  linkedin?: string;
  github?: string;
}

export interface IProject {
  name: string;
  description: string;
  technologies: string[];
  url?: string;
  github?: string;
}

export interface IResumeContent {
  personalInfo: IPersonalInfo;
  summary: string;
  skills: string[];
  experience: any[]; // Reusing IExperience from ProfileData
  projects: IProject[];
  education: any[]; // Reusing IEducation from ProfileData
}

export interface IResume extends Document {
  userId: string;
  clerkId: string;
  content: IResumeContent;
  pdfUrl?: string;
  status: 'generating' | 'completed' | 'failed';
  generatedBy: 'ai' | 'manual';
  createdAt: Date;
  updatedAt: Date;
}

const PersonalInfoSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: String,
  location: String,
  website: String,
  linkedin: String,
  github: String
});

const ProjectSchema = new Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  technologies: [String],
  url: String,
  github: String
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

const ResumeContentSchema = new Schema({
  personalInfo: { type: PersonalInfoSchema, required: true },
  summary: { type: String, required: true },
  skills: [String],
  experience: [ExperienceSchema],
  projects: [ProjectSchema],
  education: [EducationSchema]
});

const ResumeSchema: Schema = new Schema({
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
  content: {
    type: ResumeContentSchema,
    required: true
  },
  pdfUrl: String,
  status: {
    type: String,
    enum: ['generating', 'completed', 'failed'],
    default: 'generating'
  },
  generatedBy: {
    type: String,
    enum: ['ai', 'manual'],
    default: 'ai'
  }
}, {
  timestamps: true
});

// Index for faster queries
ResumeSchema.index({ clerkId: 1 });
ResumeSchema.index({ userId: 1 });
ResumeSchema.index({ status: 1 });

export default mongoose.model<IResume>('Resume', ResumeSchema);