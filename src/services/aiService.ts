import axios from 'axios';

export class AIService {
  private apiKey: string;
  private baseUrl: string;

  constructor() {
    this.apiKey = process.env.HUGGING_FACE_API_KEY || '';
    this.baseUrl = 'https://api-inference.huggingface.co/models';
  }

  /**
   * Generate resume content using Hugging Face AI
   */
  async generateResumeContent(profileData: any, options: {
    style?: string;
    focusArea?: string;
  } = {}): Promise<any> {
    try {
      const prompt = this.buildResumePrompt(profileData, options);
      
      // Use a text generation model (e.g., GPT-2 or similar)
      const response = await this.callHuggingFaceAPI(
        'microsoft/DialoGPT-large', // You can change this to other models
        prompt
      );

      // Parse and structure the AI response
      const resumeContent = this.parseAIResponse(response, profileData);
      
      return resumeContent;
    } catch (error) {
      console.error('Error generating resume content:', error);
      throw new Error('Failed to generate resume content with AI');
    }
  }

  /**
   * Generate professional summary using AI
   */
  async generateSummary(profileData: any): Promise<string> {
    try {
      const prompt = this.buildSummaryPrompt(profileData);
      
      const response = await this.callHuggingFaceAPI(
        'microsoft/DialoGPT-large',
        prompt
      );

      return this.extractSummaryFromResponse(response);
    } catch (error) {
      console.error('Error generating summary:', error);
      throw new Error('Failed to generate professional summary');
    }
  }

  /**
   * Enhance project descriptions using AI
   */
  async enhanceProjectDescriptions(projects: any[]): Promise<any[]> {
    try {
      const enhancedProjects = [];

      for (const project of projects) {
        const prompt = this.buildProjectEnhancementPrompt(project);
        
        const response = await this.callHuggingFaceAPI(
          'microsoft/DialoGPT-large',
          prompt
        );

        const enhancedDescription = this.extractProjectDescriptionFromResponse(response);
        
        enhancedProjects.push({
          ...project,
          description: enhancedDescription || project.description
        });
      }

      return enhancedProjects;
    } catch (error) {
      console.error('Error enhancing project descriptions:', error);
      // Return original projects if enhancement fails
      return projects;
    }
  }

  /**
   * Call Hugging Face API
   */
  private async callHuggingFaceAPI(model: string, prompt: string): Promise<any> {
    try {
      const response = await axios.post(
        `${this.baseUrl}/${model}`,
        {
          inputs: prompt,
          parameters: {
            max_length: 500,
            temperature: 0.7,
            do_sample: true,
            top_p: 0.9
          }
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 30000 // 30 second timeout
        }
      );

      return response.data;
    } catch (error: any) {
      if (error.response?.status === 503) {
        // Model is loading, wait and retry
        await this.delay(20000); // Wait 20 seconds
        return this.callHuggingFaceAPI(model, prompt);
      }
      
      console.error('Hugging Face API error:', error.response?.data || error.message);
      throw new Error('AI service temporarily unavailable');
    }
  }

  /**
   * Build comprehensive resume prompt
   */
  private buildResumePrompt(profileData: any, options: any): string {
    const { style = 'professional', focusArea = 'full-stack development' } = options;
    
    let prompt = `Generate a ${style} resume for a ${focusArea} professional.\n\n`;
    
    // Add GitHub data if available
    if (profileData.github) {
      prompt += `GitHub Profile:\n`;
      prompt += `- Username: ${profileData.github.username}\n`;
      prompt += `- ${profileData.github.repositories?.length || 0} repositories\n`;
      prompt += `- Languages: ${profileData.github.languages?.join(', ') || 'Various'}\n`;
      prompt += `- Bio: ${profileData.github.bio || 'Software Developer'}\n\n`;
      
      // Add top repositories
      if (profileData.github.repositories?.length > 0) {
        prompt += `Top Projects:\n`;
        profileData.github.repositories.slice(0, 5).forEach((repo: any) => {
          prompt += `- ${repo.name}: ${repo.description || 'No description'} (${repo.language || 'Unknown'})\n`;
        });
        prompt += '\n';
      }
    }

    // Add LinkedIn data if available
    if (profileData.linkedin) {
      prompt += `LinkedIn Profile:\n`;
      prompt += `- Name: ${profileData.linkedin.name || 'Professional'}\n`;
      prompt += `- Headline: ${profileData.linkedin.headline || 'Software Developer'}\n`;
      prompt += `- Summary: ${profileData.linkedin.summary || 'Experienced developer'}\n\n`;
      
      // Add experience
      if (profileData.linkedin.experience?.length > 0) {
        prompt += `Work Experience:\n`;
        profileData.linkedin.experience.forEach((exp: any) => {
          prompt += `- ${exp.title} at ${exp.company} (${exp.startDate} - ${exp.endDate || 'Present'})\n`;
          if (exp.description) {
            prompt += `  ${exp.description}\n`;
          }
        });
        prompt += '\n';
      }

      // Add education
      if (profileData.linkedin.education?.length > 0) {
        prompt += `Education:\n`;
        profileData.linkedin.education.forEach((edu: any) => {
          prompt += `- ${edu.degree} in ${edu.field || 'Computer Science'} from ${edu.school}\n`;
        });
        prompt += '\n';
      }

      // Add skills
      if (profileData.linkedin.skills?.length > 0) {
        prompt += `Skills: ${profileData.linkedin.skills.join(', ')}\n\n`;
      }
    }

    prompt += `Please generate a comprehensive, ${style} resume with the following sections:\n`;
    prompt += `1. Professional Summary (2-3 sentences)\n`;
    prompt += `2. Technical Skills\n`;
    prompt += `3. Work Experience\n`;
    prompt += `4. Projects\n`;
    prompt += `5. Education\n\n`;
    prompt += `Focus on ${focusArea} and make it compelling for employers.\n`;
    prompt += `Resume content:`;

    return prompt;
  }

  /**
   * Build summary-specific prompt
   */
  private buildSummaryPrompt(profileData: any): string {
    let prompt = `Write a professional summary for a software developer with the following background:\n\n`;
    
    if (profileData.github) {
      prompt += `GitHub: ${profileData.github.repositories?.length || 0} repositories, `;
      prompt += `languages include ${profileData.github.languages?.slice(0, 5).join(', ') || 'various technologies'}\n`;
    }

    if (profileData.linkedin) {
      prompt += `Experience: ${profileData.linkedin.headline || 'Software Developer'}\n`;
      if (profileData.linkedin.experience?.length > 0) {
        const latestJob = profileData.linkedin.experience[0];
        prompt += `Currently: ${latestJob.title} at ${latestJob.company}\n`;
      }
    }

    prompt += `\nWrite a 2-3 sentence professional summary that highlights their expertise and value proposition:\n`;
    
    return prompt;
  }

  /**
   * Build project enhancement prompt
   */
  private buildProjectEnhancementPrompt(project: any): string {
    let prompt = `Enhance this project description for a resume:\n\n`;
    prompt += `Project: ${project.name}\n`;
    prompt += `Current Description: ${project.description || 'No description provided'}\n`;
    prompt += `Technologies: ${project.technologies?.join(', ') || project.language || 'Various'}\n`;
    prompt += `Stars: ${project.stars || 0}\n\n`;
    prompt += `Write a compelling 1-2 sentence description that highlights the project's impact and technical complexity:\n`;
    
    return prompt;
  }

  /**
   * Parse AI response and structure resume content
   */
  private parseAIResponse(response: any, profileData: any): any {
    try {
      // Extract text from Hugging Face response
      let generatedText = '';
      if (Array.isArray(response) && response[0]?.generated_text) {
        generatedText = response[0].generated_text;
      } else if (response.generated_text) {
        generatedText = response.generated_text;
      } else {
        // Fallback to structured resume
        return this.createFallbackResume(profileData);
      }

      // Parse the generated text into structured resume sections
      const resumeContent = this.parseGeneratedText(generatedText, profileData);
      
      return resumeContent;
    } catch (error) {
      console.error('Error parsing AI response:', error);
      return this.createFallbackResume(profileData);
    }
  }

  /**
   * Parse generated text into structured resume
   */
  private parseGeneratedText(text: string, profileData: any): any {
    // This is a simplified parser - in production, you'd want more sophisticated parsing
    const sections = text.split('\n\n');
    
    return {
      personalInfo: this.extractPersonalInfo(profileData),
      summary: this.extractSummaryFromText(text) || this.generateFallbackSummary(profileData),
      skills: this.extractSkills(profileData),
      experience: this.extractExperience(profileData),
      projects: this.extractProjects(profileData),
      education: this.extractEducation(profileData)
    };
  }

  /**
   * Extract personal information
   */
  private extractPersonalInfo(profileData: any): any {
    const personalInfo: any = {
      name: 'Professional Developer',
      email: 'developer@example.com'
    };

    if (profileData.linkedin) {
      personalInfo.name = profileData.linkedin.name || personalInfo.name;
      personalInfo.email = profileData.linkedin.email || personalInfo.email;
      personalInfo.location = profileData.linkedin.location;
      personalInfo.linkedin = `linkedin.com/in/${profileData.linkedin.id}`;
    }

    if (profileData.github) {
      personalInfo.github = `github.com/${profileData.github.username}`;
    }

    return personalInfo;
  }

  /**
   * Extract summary from generated text
   */
  private extractSummaryFromText(text: string): string | null {
    // Look for summary section in generated text
    const summaryMatch = text.match(/(?:Professional Summary|Summary):?\s*([^]*?)(?:\n\n|\n[A-Z])/i);
    if (summaryMatch && summaryMatch[1]) {
      return summaryMatch[1].trim();
    }
    return null;
  }

  /**
   * Extract summary from AI response
   */
  private extractSummaryFromResponse(response: any): string {
    try {
      if (Array.isArray(response) && response[0]?.generated_text) {
        return response[0].generated_text.trim();
      } else if (response.generated_text) {
        return response.generated_text.trim();
      }
      return 'Experienced software developer with expertise in modern web technologies.';
    } catch (error) {
      return 'Experienced software developer with expertise in modern web technologies.';
    }
  }

  /**
   * Extract project description from AI response
   */
  private extractProjectDescriptionFromResponse(response: any): string | null {
    try {
      if (Array.isArray(response) && response[0]?.generated_text) {
        return response[0].generated_text.trim();
      } else if (response.generated_text) {
        return response.generated_text.trim();
      }
      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Extract skills from profile data
   */
  private extractSkills(profileData: any): string[] {
    const skills = new Set<string>();

    // Add GitHub languages
    if (profileData.github?.languages) {
      profileData.github.languages.forEach((lang: string) => skills.add(lang));
    }

    // Add LinkedIn skills
    if (profileData.linkedin?.skills) {
      profileData.linkedin.skills.forEach((skill: string) => skills.add(skill));
    }

    // Add common web development skills if none found
    if (skills.size === 0) {
      ['JavaScript', 'TypeScript', 'React', 'Node.js', 'HTML', 'CSS'].forEach(skill => skills.add(skill));
    }

    return Array.from(skills);
  }

  /**
   * Extract experience from profile data
   */
  private extractExperience(profileData: any): any[] {
    if (profileData.linkedin?.experience) {
      return profileData.linkedin.experience;
    }
    
    // Fallback experience
    return [{
      title: 'Software Developer',
      company: 'Tech Company',
      location: 'Remote',
      startDate: '2022-01',
      endDate: null,
      current: true,
      description: 'Developing modern web applications using cutting-edge technologies.'
    }];
  }

  /**
   * Extract projects from profile data
   */
  private extractProjects(profileData: any): any[] {
    if (profileData.github?.repositories) {
      return profileData.github.repositories.slice(0, 5).map((repo: any) => ({
        name: repo.name,
        description: repo.description || 'A software project showcasing technical skills.',
        technologies: repo.language ? [repo.language] : ['JavaScript'],
        url: repo.url,
        github: repo.url
      }));
    }

    return [];
  }

  /**
   * Extract education from profile data
   */
  private extractEducation(profileData: any): any[] {
    if (profileData.linkedin?.education) {
      return profileData.linkedin.education;
    }

    // Fallback education
    return [{
      school: 'University of Technology',
      degree: 'Bachelor of Science',
      field: 'Computer Science',
      startDate: '2018-09',
      endDate: '2022-05',
      description: 'Focused on software engineering and web development.'
    }];
  }

  /**
   * Generate fallback summary
   */
  private generateFallbackSummary(profileData: any): string {
    let summary = 'Experienced software developer with expertise in ';
    
    const skills = this.extractSkills(profileData);
    if (skills.length > 0) {
      summary += skills.slice(0, 3).join(', ');
    } else {
      summary += 'modern web technologies';
    }
    
    summary += '. Passionate about creating efficient, scalable solutions and staying current with industry best practices.';
    
    return summary;
  }

  /**
   * Create fallback resume when AI fails
   */
  private createFallbackResume(profileData: any): any {
    return {
      personalInfo: this.extractPersonalInfo(profileData),
      summary: this.generateFallbackSummary(profileData),
      skills: this.extractSkills(profileData),
      experience: this.extractExperience(profileData),
      projects: this.extractProjects(profileData),
      education: this.extractEducation(profileData)
    };
  }

  /**
   * Utility function to add delay
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default new AIService();