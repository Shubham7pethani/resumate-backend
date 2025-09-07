import axios from 'axios';
import crypto from 'crypto';

export class LinkedInService {
  private clientId: string;
  private clientSecret: string;
  private redirectUri: string;

  constructor() {
    this.clientId = process.env.LINKEDIN_CLIENT_ID || '';
    this.clientSecret = process.env.LINKEDIN_CLIENT_SECRET || '';
    // Redirect to backend route which handles the callback
    this.redirectUri = `${process.env.BACKEND_URL || 'http://localhost:5000'}/api/linkedin/callback`;
  }

  /**
   * Generate LinkedIn OAuth authorization URL
   */
  generateAuthUrl(state: string): string {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      state,
      // Request required OpenID Connect scopes
      scope: 'openid profile email'
    });

    return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
  }

  /**
   * Exchange authorization code for access token
   */
  async exchangeCodeForToken(code: string): Promise<string> {
    try {
      const response = await axios.post(
        'https://www.linkedin.com/oauth/v2/accessToken',
        new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: this.redirectUri,
          client_id: this.clientId,
          client_secret: this.clientSecret
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json'
          }
        }
      );

      if (response.data.error) {
        throw new Error(`LinkedIn OAuth error: ${response.data.error_description}`);
      }

      return response.data.access_token;
    } catch (error) {
      console.error('Error exchanging code for token:', error);
      throw new Error('Failed to exchange authorization code for access token');
    }
  }

  /**
   * Get user profile from LinkedIn API
   */
  async getUserProfile(accessToken: string): Promise<any> {
    try {
      // Use OpenID Connect userinfo endpoint
      const response = await axios.get(
        'https://api.linkedin.com/v2/userinfo',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json'
          }
        }
      );

      // Map OIDC fields to the existing shape the app expects
      const data = response.data || {};
      return {
        id: data.sub,
        firstName: { localized: { en_US: data.given_name } },
        lastName: { localized: { en_US: data.family_name } },
        email: data.email || data.email_verified ? data.email : '',
        headline: data.nickname || data.preferred_username || '',
        summary: '',
        location: { name: '' },
        industry: ''
      };
    } catch (error) {
      console.error('Error fetching LinkedIn user profile (OIDC):', error);
      throw new Error('Failed to fetch LinkedIn user profile');
    }
  }

  /**
   * Get user email from LinkedIn API
   */
  async getUserEmail(accessToken: string): Promise<string> {
    try {
      const response = await axios.get(
        'https://api.linkedin.com/v2/emailAddress?q=members&projection=(elements*(handle~))',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json'
          }
        }
      );

      const email = response.data.elements?.[0]?.['handle~']?.emailAddress;
      return email || '';
    } catch (error) {
      console.error('Error fetching LinkedIn email:', error);
      return '';
    }
  }

  /**
   * Get user positions (work experience) from LinkedIn API
   */
  async getUserPositions(accessToken: string): Promise<any[]> {
    try {
      // Note: LinkedIn's v2 API has limited access to positions data
      // This is a simplified implementation that would work with full API access
      const response = await axios.get(
        'https://api.linkedin.com/v2/people/~?projection=(positions)',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json'
          }
        }
      );

      // LinkedIn API structure for positions
      const positions = response.data.positions?.values || [];
      
      return positions.map((position: any) => ({
        title: position.title || '',
        company: position.company?.name || '',
        location: position.location?.name || '',
        startDate: this.formatLinkedInDate(position.startDate),
        endDate: position.endDate ? this.formatLinkedInDate(position.endDate) : null,
        current: !position.endDate,
        description: position.summary || ''
      }));
    } catch (error) {
      console.error('Error fetching LinkedIn positions:', error);
      // Return empty array if positions can't be fetched
      return [];
    }
  }

  /**
   * Get user education from LinkedIn API
   */
  async getUserEducation(accessToken: string): Promise<any[]> {
    try {
      const response = await axios.get(
        'https://api.linkedin.com/v2/people/~?projection=(educations)',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json'
          }
        }
      );

      const educations = response.data.educations?.values || [];
      
      return educations.map((education: any) => ({
        school: education.schoolName || '',
        degree: education.degree || '',
        field: education.fieldOfStudy || '',
        startDate: this.formatLinkedInDate(education.startDate),
        endDate: education.endDate ? this.formatLinkedInDate(education.endDate) : null,
        description: education.notes || ''
      }));
    } catch (error) {
      console.error('Error fetching LinkedIn education:', error);
      return [];
    }
  }

  /**
   * Get user skills from LinkedIn API
   */
  async getUserSkills(accessToken: string): Promise<string[]> {
    try {
      const response = await axios.get(
        'https://api.linkedin.com/v2/people/~?projection=(skills)',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json'
          }
        }
      );

      const skills = response.data.skills?.values || [];
      
      return skills.map((skill: any) => skill.skill?.name || '').filter(Boolean);
    } catch (error) {
      console.error('Error fetching LinkedIn skills:', error);
      return [];
    }
  }

  /**
   * Format LinkedIn date object to string
   */
  private formatLinkedInDate(dateObj: any): string {
    if (!dateObj) return '';
    
    const year = dateObj.year || '';
    const month = dateObj.month ? String(dateObj.month).padStart(2, '0') : '01';
    
    return year ? `${year}-${month}` : '';
  }

  /**
   * Generate secure state parameter for OAuth
   */
  generateState(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Validate state parameter
   */
  validateState(receivedState: string, expectedState: string): boolean {
    return receivedState === expectedState;
  }

  /**
   * Process and structure LinkedIn data for storage
   */
  async processLinkedInData(accessToken: string): Promise<any> {
    try {
      // Get user profile via OIDC userinfo
      const profile = await this.getUserProfile(accessToken);

      // Prefer OIDC email; only call legacy email endpoint if explicitly allowed
      const oidcEmail = (profile as any).email || '';
      const useLegacyApis = (process.env.LINKEDIN_OIDC_ONLY || 'true') === 'false';
      const email = oidcEmail || (useLegacyApis ? await this.getUserEmail(accessToken) : '');

      // Optionally fetch enriched data from legacy v2 endpoints (often restricted)
      const experience = useLegacyApis ? await this.getUserPositions(accessToken) : [];
      const education = useLegacyApis ? await this.getUserEducation(accessToken) : [];
      const skills = useLegacyApis ? await this.getUserSkills(accessToken) : [];

      // Format name
      const firstName = profile.firstName?.localized?.en_US || '';
      const lastName = profile.lastName?.localized?.en_US || '';
      const fullName = `${firstName} ${lastName}`.trim();

      return {
        id: profile.id,
        name: fullName,
        firstName,
        lastName,
        email,
        headline: profile.headline || '',
        summary: profile.summary || '',
        location: profile.location?.name || '',
        industry: profile.industry || '',
        experience,
        education,
        skills
      };
    } catch (error) {
      console.error('Error processing LinkedIn data:', error);
      throw new Error('Failed to process LinkedIn data');
    }
  }

  /**
   * Create mock LinkedIn data for development/testing
   * (Since LinkedIn API access is limited)
   */
  createMockLinkedInData(profile: any): any {
    return {
      id: profile.id,
      name: `${profile.firstName?.localized?.en_US || ''} ${profile.lastName?.localized?.en_US || ''}`.trim(),
      firstName: profile.firstName?.localized?.en_US || '',
      lastName: profile.lastName?.localized?.en_US || '',
      email: 'user@example.com', // Would come from email API
      headline: profile.headline || 'Professional Developer',
      summary: profile.summary || 'Experienced software developer with expertise in modern web technologies.',
      location: profile.location?.name || 'San Francisco, CA',
      industry: profile.industry || 'Technology',
      experience: [
        {
          title: 'Senior Software Engineer',
          company: 'Tech Company Inc.',
          location: 'San Francisco, CA',
          startDate: '2022-01',
          endDate: null,
          current: true,
          description: 'Leading development of web applications using modern technologies.'
        },
        {
          title: 'Software Engineer',
          company: 'Previous Company',
          location: 'San Francisco, CA',
          startDate: '2020-06',
          endDate: '2021-12',
          current: false,
          description: 'Developed and maintained web applications and APIs.'
        }
      ],
      education: [
        {
          school: 'University of Technology',
          degree: 'Bachelor of Science',
          field: 'Computer Science',
          startDate: '2016-09',
          endDate: '2020-05',
          description: 'Focused on software engineering and web development.'
        }
      ],
      skills: [
        'JavaScript', 'TypeScript', 'React', 'Node.js', 'Python', 
        'SQL', 'MongoDB', 'AWS', 'Docker', 'Git'
      ]
    };
  }
}

export default new LinkedInService();