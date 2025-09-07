import puppeteer from 'puppeteer';
import path from 'path';
import fs from 'fs/promises';

export class PDFService {
  private templatesDir: string;

  constructor() {
    this.templatesDir = path.join(__dirname, '../templates');
  }

  /**
   * Generate PDF from resume content
   */
  async generateResumePDF(resumeContent: any, options: {
    template?: string;
    format?: 'A4' | 'Letter';
  } = {}): Promise<Buffer> {
    try {
      const { template = 'professional', format = 'A4' } = options;
      
      // Generate HTML from resume content
      const html = await this.generateResumeHTML(resumeContent, template);
      
      // Convert HTML to PDF
      const pdfBuffer = await this.htmlToPDF(html, { format });
      
      return pdfBuffer;
    } catch (error) {
      console.error('Error generating PDF:', error);
      throw new Error('Failed to generate PDF');
    }
  }

  /**
   * Generate HTML from resume content
   */
  private async generateResumeHTML(resumeContent: any, template: string): Promise<string> {
    try {
      // Load template
      const templateHTML = await this.loadTemplate(template);
      
      // Replace placeholders with actual content
      const html = this.populateTemplate(templateHTML, resumeContent);
      
      return html;
    } catch (error) {
      console.error('Error generating HTML:', error);
      throw new Error('Failed to generate HTML template');
    }
  }

  /**
   * Load HTML template
   */
  private async loadTemplate(templateName: string): Promise<string> {
    try {
      const templatePath = path.join(this.templatesDir, `${templateName}.html`);
      
      // Check if template exists, if not use default
      try {
        await fs.access(templatePath);
        return await fs.readFile(templatePath, 'utf-8');
      } catch {
        // Use built-in template if file doesn't exist
        return this.getBuiltInTemplate(templateName);
      }
    } catch (error) {
      console.error('Error loading template:', error);
      return this.getBuiltInTemplate('professional');
    }
  }

  /**
   * Get built-in HTML template
   */
  private getBuiltInTemplate(templateName: string): string {
    const templates = {
      professional: this.getProfessionalTemplate(),
      modern: this.getModernTemplate(),
      creative: this.getCreativeTemplate(),
      technical: this.getTechnicalTemplate()
    };

    return templates[templateName as keyof typeof templates] || templates.professional;
  }

  /**
   * Professional template
   */
  private getProfessionalTemplate(): string {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{name}} - Resume</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Arial', sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 800px;
            margin: 0 auto;
            padding: 40px 20px;
            background: white;
        }
        
        .header {
            text-align: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 2px solid #2c3e50;
        }
        
        .name {
            font-size: 2.5em;
            font-weight: bold;
            color: #2c3e50;
            margin-bottom: 10px;
        }
        
        .contact-info {
            font-size: 1.1em;
            color: #666;
        }
        
        .contact-info span {
            margin: 0 15px;
        }
        
        .section {
            margin-bottom: 30px;
        }
        
        .section-title {
            font-size: 1.4em;
            font-weight: bold;
            color: #2c3e50;
            margin-bottom: 15px;
            padding-bottom: 5px;
            border-bottom: 1px solid #bdc3c7;
        }
        
        .summary {
            font-size: 1.1em;
            line-height: 1.7;
            color: #555;
            text-align: justify;
        }
        
        .skills-list {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
        }
        
        .skill-tag {
            background: #3498db;
            color: white;
            padding: 5px 12px;
            border-radius: 15px;
            font-size: 0.9em;
        }
        
        .experience-item, .education-item, .project-item {
            margin-bottom: 20px;
            padding-left: 20px;
            border-left: 3px solid #3498db;
        }
        
        .item-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 5px;
        }
        
        .item-title {
            font-size: 1.2em;
            font-weight: bold;
            color: #2c3e50;
        }
        
        .item-company {
            font-size: 1.1em;
            color: #3498db;
            font-weight: 600;
        }
        
        .item-date {
            font-size: 0.9em;
            color: #666;
            font-style: italic;
        }
        
        .item-description {
            margin-top: 8px;
            color: #555;
            line-height: 1.6;
        }
        
        .project-tech {
            margin-top: 8px;
            font-size: 0.9em;
            color: #666;
        }
        
        .project-tech strong {
            color: #2c3e50;
        }
        
        @media print {
            body {
                padding: 20px;
            }
            
            .section {
                page-break-inside: avoid;
            }
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="name">{{name}}</div>
        <div class="contact-info">
            <span>{{email}}</span>
            {{#phone}}<span>{{phone}}</span>{{/phone}}
            {{#location}}<span>{{location}}</span>{{/location}}
            {{#linkedin}}<span>{{linkedin}}</span>{{/linkedin}}
            {{#github}}<span>{{github}}</span>{{/github}}
        </div>
    </div>

    {{#summary}}
    <div class="section">
        <div class="section-title">Professional Summary</div>
        <div class="summary">{{summary}}</div>
    </div>
    {{/summary}}

    {{#skills}}
    <div class="section">
        <div class="section-title">Technical Skills</div>
        <div class="skills-list">
            {{#skills}}
            <span class="skill-tag">{{.}}</span>
            {{/skills}}
        </div>
    </div>
    {{/skills}}

    {{#experience}}
    <div class="section">
        <div class="section-title">Work Experience</div>
        {{#experience}}
        <div class="experience-item">
            <div class="item-header">
                <div>
                    <div class="item-title">{{title}}</div>
                    <div class="item-company">{{company}}</div>
                </div>
                <div class="item-date">{{startDate}} - {{#endDate}}{{endDate}}{{/endDate}}{{^endDate}}Present{{/endDate}}</div>
            </div>
            {{#description}}
            <div class="item-description">{{description}}</div>
            {{/description}}
        </div>
        {{/experience}}
    </div>
    {{/experience}}

    {{#projects}}
    <div class="section">
        <div class="section-title">Projects</div>
        {{#projects}}
        <div class="project-item">
            <div class="item-header">
                <div class="item-title">{{name}}</div>
            </div>
            <div class="item-description">{{description}}</div>
            {{#technologies}}
            <div class="project-tech">
                <strong>Technologies:</strong> {{#technologies}}{{.}}{{^@last}}, {{/@last}}{{/technologies}}
            </div>
            {{/technologies}}
        </div>
        {{/projects}}
    </div>
    {{/projects}}

    {{#education}}
    <div class="section">
        <div class="section-title">Education</div>
        {{#education}}
        <div class="education-item">
            <div class="item-header">
                <div>
                    <div class="item-title">{{degree}}{{#field}} in {{field}}{{/field}}</div>
                    <div class="item-company">{{school}}</div>
                </div>
                <div class="item-date">{{startDate}} - {{#endDate}}{{endDate}}{{/endDate}}{{^endDate}}Present{{/endDate}}</div>
            </div>
            {{#description}}
            <div class="item-description">{{description}}</div>
            {{/description}}
        </div>
        {{/education}}
    </div>
    {{/education}}
</body>
</html>`;
  }

  /**
   * Modern template
   */
  private getModernTemplate(): string {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{name}} - Resume</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            line-height: 1.6;
            color: #333;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 20px;
        }
        
        .container {
            max-width: 800px;
            margin: 0 auto;
            background: white;
            border-radius: 15px;
            overflow: hidden;
            box-shadow: 0 20px 40px rgba(0,0,0,0.1);
        }
        
        .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 40px;
            text-align: center;
        }
        
        .name {
            font-size: 2.8em;
            font-weight: 300;
            margin-bottom: 10px;
        }
        
        .contact-info {
            font-size: 1.1em;
            opacity: 0.9;
        }
        
        .content {
            padding: 40px;
        }
        
        .section {
            margin-bottom: 35px;
        }
        
        .section-title {
            font-size: 1.5em;
            font-weight: 600;
            color: #667eea;
            margin-bottom: 20px;
            position: relative;
        }
        
        .section-title::after {
            content: '';
            position: absolute;
            bottom: -5px;
            left: 0;
            width: 50px;
            height: 3px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 2px;
        }
        
        .summary {
            font-size: 1.1em;
            line-height: 1.8;
            color: #555;
        }
        
        .skills-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
            gap: 10px;
        }
        
        .skill-tag {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 8px 15px;
            border-radius: 25px;
            text-align: center;
            font-size: 0.9em;
            font-weight: 500;
        }
        
        .timeline-item {
            position: relative;
            padding-left: 30px;
            margin-bottom: 25px;
        }
        
        .timeline-item::before {
            content: '';
            position: absolute;
            left: 0;
            top: 5px;
            width: 12px;
            height: 12px;
            background: #667eea;
            border-radius: 50%;
        }
        
        .timeline-item::after {
            content: '';
            position: absolute;
            left: 5px;
            top: 17px;
            width: 2px;
            height: calc(100% - 12px);
            background: #e0e0e0;
        }
        
        .timeline-item:last-child::after {
            display: none;
        }
        
        .item-title {
            font-size: 1.3em;
            font-weight: 600;
            color: #333;
            margin-bottom: 5px;
        }
        
        .item-company {
            font-size: 1.1em;
            color: #667eea;
            font-weight: 500;
            margin-bottom: 5px;
        }
        
        .item-date {
            font-size: 0.9em;
            color: #888;
            margin-bottom: 10px;
        }
        
        .item-description {
            color: #555;
            line-height: 1.6;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="name">{{name}}</div>
            <div class="contact-info">
                {{email}} • {{#phone}}{{phone}} • {{/phone}}{{#location}}{{location}}{{/location}}
            </div>
        </div>
        
        <div class="content">
            {{#summary}}
            <div class="section">
                <div class="section-title">About Me</div>
                <div class="summary">{{summary}}</div>
            </div>
            {{/summary}}

            {{#skills}}
            <div class="section">
                <div class="section-title">Skills</div>
                <div class="skills-grid">
                    {{#skills}}
                    <div class="skill-tag">{{.}}</div>
                    {{/skills}}
                </div>
            </div>
            {{/skills}}

            {{#experience}}
            <div class="section">
                <div class="section-title">Experience</div>
                {{#experience}}
                <div class="timeline-item">
                    <div class="item-title">{{title}}</div>
                    <div class="item-company">{{company}}</div>
                    <div class="item-date">{{startDate}} - {{#endDate}}{{endDate}}{{/endDate}}{{^endDate}}Present{{/endDate}}</div>
                    {{#description}}
                    <div class="item-description">{{description}}</div>
                    {{/description}}
                </div>
                {{/experience}}
            </div>
            {{/experience}}

            {{#projects}}
            <div class="section">
                <div class="section-title">Projects</div>
                {{#projects}}
                <div class="timeline-item">
                    <div class="item-title">{{name}}</div>
                    <div class="item-description">{{description}}</div>
                </div>
                {{/projects}}
            </div>
            {{/projects}}

            {{#education}}
            <div class="section">
                <div class="section-title">Education</div>
                {{#education}}
                <div class="timeline-item">
                    <div class="item-title">{{degree}}{{#field}} in {{field}}{{/field}}</div>
                    <div class="item-company">{{school}}</div>
                    <div class="item-date">{{startDate}} - {{#endDate}}{{endDate}}{{/endDate}}{{^endDate}}Present{{/endDate}}</div>
                </div>
                {{/education}}
            </div>
            {{/education}}
        </div>
    </div>
</body>
</html>`;
  }

  /**
   * Creative template
   */
  private getCreativeTemplate(): string {
    return this.getProfessionalTemplate(); // Simplified for now
  }

  /**
   * Technical template
   */
  private getTechnicalTemplate(): string {
    return this.getProfessionalTemplate(); // Simplified for now
  }

  /**
   * Populate template with resume data
   */
  private populateTemplate(template: string, resumeContent: any): string {
    let html = template;
    
    // Simple template replacement (in production, use a proper template engine like Handlebars)
    const personalInfo = resumeContent.personalInfo || {};
    
    html = html.replace(/{{name}}/g, personalInfo.name || 'Your Name');
    html = html.replace(/{{email}}/g, personalInfo.email || 'your.email@example.com');
    html = html.replace(/{{phone}}/g, personalInfo.phone || '');
    html = html.replace(/{{location}}/g, personalInfo.location || '');
    html = html.replace(/{{linkedin}}/g, personalInfo.linkedin || '');
    html = html.replace(/{{github}}/g, personalInfo.github || '');
    html = html.replace(/{{summary}}/g, resumeContent.summary || '');

    // Handle skills
    if (resumeContent.skills && resumeContent.skills.length > 0) {
      const skillsHtml = resumeContent.skills.map((skill: string) => 
        `<span class="skill-tag">${skill}</span>`
      ).join('');
      html = html.replace(/{{#skills}}[\s\S]*?{{\/skills}}/g, 
        `<div class="skills-list">${skillsHtml}</div>`);
    } else {
      html = html.replace(/{{#skills}}[\s\S]*?{{\/skills}}/g, '');
    }

    // Handle experience
    if (resumeContent.experience && resumeContent.experience.length > 0) {
      const experienceHtml = resumeContent.experience.map((exp: any) => `
        <div class="experience-item timeline-item">
          <div class="item-title">${exp.title || ''}</div>
          <div class="item-company">${exp.company || ''}</div>
          <div class="item-date">${exp.startDate || ''} - ${exp.endDate || 'Present'}</div>
          ${exp.description ? `<div class="item-description">${exp.description}</div>` : ''}
        </div>
      `).join('');
      html = html.replace(/{{#experience}}[\s\S]*?{{\/experience}}/g, experienceHtml);
    } else {
      html = html.replace(/{{#experience}}[\s\S]*?{{\/experience}}/g, '');
    }

    // Handle projects
    if (resumeContent.projects && resumeContent.projects.length > 0) {
      const projectsHtml = resumeContent.projects.map((project: any) => `
        <div class="project-item timeline-item">
          <div class="item-title">${project.name || ''}</div>
          <div class="item-description">${project.description || ''}</div>
          ${project.technologies ? `<div class="project-tech"><strong>Technologies:</strong> ${project.technologies.join(', ')}</div>` : ''}
        </div>
      `).join('');
      html = html.replace(/{{#projects}}[\s\S]*?{{\/projects}}/g, projectsHtml);
    } else {
      html = html.replace(/{{#projects}}[\s\S]*?{{\/projects}}/g, '');
    }

    // Handle education
    if (resumeContent.education && resumeContent.education.length > 0) {
      const educationHtml = resumeContent.education.map((edu: any) => `
        <div class="education-item timeline-item">
          <div class="item-title">${edu.degree || ''}${edu.field ? ` in ${edu.field}` : ''}</div>
          <div class="item-company">${edu.school || ''}</div>
          <div class="item-date">${edu.startDate || ''} - ${edu.endDate || 'Present'}</div>
          ${edu.description ? `<div class="item-description">${edu.description}</div>` : ''}
        </div>
      `).join('');
      html = html.replace(/{{#education}}[\s\S]*?{{\/education}}/g, educationHtml);
    } else {
      html = html.replace(/{{#education}}[\s\S]*?{{\/education}}/g, '');
    }

    // Clean up any remaining template tags
    html = html.replace(/{{#\w+}}[\s\S]*?{{\/\w+}}/g, '');
    html = html.replace(/{{[^}]+}}/g, '');

    return html;
  }

  /**
   * Convert HTML to PDF using Puppeteer
   */
  private async htmlToPDF(html: string, options: {
    format?: 'A4' | 'Letter';
  } = {}): Promise<Buffer> {
    let browser;
    
    try {
      browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
      
      const page = await browser.newPage();
      
      // Set content
      await page.setContent(html, {
        waitUntil: 'networkidle0'
      });
      
      // Generate PDF
      const pdfBuffer = await page.pdf({
        format: options.format || 'A4',
        printBackground: true,
        margin: {
          top: '0.5in',
          right: '0.5in',
          bottom: '0.5in',
          left: '0.5in'
        }
      });
      
      return Buffer.from(pdfBuffer);
    } catch (error) {
      console.error('Error converting HTML to PDF:', error);
      throw new Error('Failed to convert HTML to PDF');
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }

  /**
   * Save PDF to file system (optional)
   */
  async savePDFToFile(pdfBuffer: Buffer, filename: string): Promise<string> {
    try {
      const uploadsDir = path.join(__dirname, '../uploads');
      
      // Ensure uploads directory exists
      try {
        await fs.access(uploadsDir);
      } catch {
        await fs.mkdir(uploadsDir, { recursive: true });
      }
      
      const filePath = path.join(uploadsDir, filename);
      await fs.writeFile(filePath, pdfBuffer);
      
      return filePath;
    } catch (error) {
      console.error('Error saving PDF to file:', error);
      throw new Error('Failed to save PDF file');
    }
  }
}

export default new PDFService();