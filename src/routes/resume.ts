import express from 'express';
import { authenticateUser, AuthenticatedRequest } from '../middleware/auth';
import resumeService from '../services/resumeService';

const router = express.Router();

/**
 * Generate a new resume
 */
router.post('/generate', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { style, focusArea } = req.body;

    // Check if user can generate resume
    const eligibility = await resumeService.canGenerateResume(req.userId);
    
    if (!eligibility.canGenerate) {
      return res.status(400).json({ 
        error: eligibility.reason,
        requirements: eligibility.requirements
      });
    }

    // Generate resume
    const resume = await resumeService.generateResume(req.userId, {
      style: style || 'professional',
      focusArea: focusArea || 'full-stack development'
    });

    res.json({
      message: 'Resume generated successfully',
      resume
    });
  } catch (error: any) {
    console.error('Error generating resume:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to generate resume'
    });
  }
});

/**
 * Get user's resumes
 */
router.get('/', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const resumes = await resumeService.getUserResumes(req.userId);
    
    res.json({
      resumes,
      total: resumes.length
    });
  } catch (error: any) {
    console.error('Error fetching resumes:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to fetch resumes'
    });
  }
});

/**
 * Get a specific resume
 */
router.get('/:resumeId', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { resumeId } = req.params;
    const resume = await resumeService.getResumeById(resumeId, req.userId);
    
    res.json(resume);
  } catch (error: any) {
    console.error('Error fetching resume:', error);
    const statusCode = error.message === 'Resume not found' ? 404 : 500;
    res.status(statusCode).json({ 
      error: error.message || 'Failed to fetch resume'
    });
  }
});

/**
 * Update resume content
 */
router.put('/:resumeId', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { resumeId } = req.params;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Resume content is required' });
    }

    const resume = await resumeService.updateResume(resumeId, req.userId, content);
    
    res.json({
      message: 'Resume updated successfully',
      resume
    });
  } catch (error: any) {
    console.error('Error updating resume:', error);
    const statusCode = error.message === 'Resume not found' ? 404 : 500;
    res.status(statusCode).json({ 
      error: error.message || 'Failed to update resume'
    });
  }
});

/**
 * Delete a resume
 */
router.delete('/:resumeId', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { resumeId } = req.params;
    const deleted = await resumeService.deleteResume(resumeId, req.userId);
    
    if (!deleted) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    res.json({
      message: 'Resume deleted successfully'
    });
  } catch (error: any) {
    console.error('Error deleting resume:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to delete resume'
    });
  }
});

/**
 * Check if user can generate resume
 */
router.get('/check/eligibility', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const eligibility = await resumeService.canGenerateResume(req.userId);
    
    res.json(eligibility);
  } catch (error: any) {
    console.error('Error checking eligibility:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to check eligibility'
    });
  }
});

/**
 * Get resume generation status
 */
router.get('/:resumeId/status', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { resumeId } = req.params;
    const status = await resumeService.getGenerationStatus(resumeId, req.userId);
    
    res.json(status);
  } catch (error: any) {
    console.error('Error getting generation status:', error);
    const statusCode = error.message === 'Resume not found' ? 404 : 500;
    res.status(statusCode).json({ 
      error: error.message || 'Failed to get generation status'
    });
  }
});

/**
 * Regenerate resume with new options
 */
router.post('/:resumeId/regenerate', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { resumeId } = req.params;
    const { style, focusArea } = req.body;

    const resume = await resumeService.regenerateResume(resumeId, req.userId, {
      style: style || 'professional',
      focusArea: focusArea || 'full-stack development'
    });

    res.json({
      message: 'Resume regenerated successfully',
      resume
    });
  } catch (error: any) {
    console.error('Error regenerating resume:', error);
    const statusCode = error.message === 'Resume not found' ? 404 : 500;
    res.status(statusCode).json({ 
      error: error.message || 'Failed to regenerate resume'
    });
  }
});

/**
 * Get resume statistics (admin endpoint)
 */
router.get('/admin/stats', async (req, res) => {
  try {
    const stats = await resumeService.getResumeStats();
    res.json(stats);
  } catch (error: any) {
    console.error('Error fetching resume stats:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to fetch resume statistics'
    });
  }
});

export default router;/**

 * Download resume as PDF
 */
router.get('/:resumeId/download', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { resumeId } = req.params;
    const { template = 'professional', format = 'A4' } = req.query;

    // Get resume
    const resume = await resumeService.getResumeById(resumeId, req.userId);
    
    if (resume.status !== 'completed') {
      return res.status(400).json({ error: 'Resume is not ready for download' });
    }

    // Generate PDF
    const pdfService = require('../services/pdfService').default;
    const pdfBuffer = await pdfService.generateResumePDF(resume.content, {
      template: template as string,
      format: format as 'A4' | 'Letter'
    });

    // Set response headers
    const filename = `${resume.content.personalInfo?.name || 'Resume'}_${new Date().toISOString().split('T')[0]}.pdf`;
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);

    // Send PDF
    res.send(pdfBuffer);
  } catch (error: any) {
    console.error('Error downloading resume:', error);
    const statusCode = error.message === 'Resume not found' ? 404 : 500;
    res.status(statusCode).json({ 
      error: error.message || 'Failed to download resume'
    });
  }
});

/**
 * Preview resume as HTML
 */
router.get('/:resumeId/preview', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { resumeId } = req.params;
    const { template = 'professional' } = req.query;

    // Get resume
    const resume = await resumeService.getResumeById(resumeId, req.userId);
    
    if (resume.status !== 'completed') {
      return res.status(400).json({ error: 'Resume is not ready for preview' });
    }

    // Generate HTML preview
    const pdfService = require('../services/pdfService').default;
    const html = await pdfService.generateResumeHTML(resume.content, template as string);

    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  } catch (error: any) {
    console.error('Error previewing resume:', error);
    const statusCode = error.message === 'Resume not found' ? 404 : 500;
    res.status(statusCode).json({ 
      error: error.message || 'Failed to preview resume'
    });
  }
});