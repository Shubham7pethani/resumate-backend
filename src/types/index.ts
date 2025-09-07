export interface User {
  id: string;
  clerkId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  githubConnected: boolean;
  linkedinConnected: boolean;
  githubToken?: string;
  linkedinToken?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface GitHubData {
  username: string;
  repositories: Repository[];
  languages: string[];
  contributions: number;
  bio?: string;
}

export interface Repository {
  name: string;
  description?: string;
  language?: string;
  stars: number;
  forks: number;
  url: string;
  topics: string[];
}

export interface LinkedInData {
  headline?: string;
  summary?: string;
  experience: Experience[];
  education: Education[];
  skills: string[];
}

export interface Experience {
  title: string;
  company: string;
  location?: string;
  startDate: string;
  endDate?: string;
  description?: string;
  current: boolean;
}

export interface Education {
  school: string;
  degree: string;
  field?: string;
  startDate: string;
  endDate?: string;
  description?: string;
}

export interface ProfileData {
  userId: string;
  github?: GitHubData;
  linkedin?: LinkedInData;
  processedAt: Date;
}

export interface Resume {
  id: string;
  userId: string;
  content: {
    personalInfo: PersonalInfo;
    summary: string;
    skills: string[];
    experience: Experience[];
    projects: Project[];
    education: Education[];
  };
  pdfUrl?: string;
  createdAt: Date;
}

export interface PersonalInfo {
  name: string;
  email: string;
  phone?: string;
  location?: string;
  website?: string;
  linkedin?: string;
  github?: string;
}

export interface Project {
  name: string;
  description: string;
  technologies: string[];
  url?: string;
  github?: string;
}