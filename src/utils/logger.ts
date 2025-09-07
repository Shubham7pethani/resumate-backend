import fs from 'fs';
import path from 'path';

export enum LogLevel {
  ERROR = 'ERROR',
  WARN = 'WARN',
  INFO = 'INFO',
  DEBUG = 'DEBUG'
}

class Logger {
  private logDir: string;

  constructor() {
    this.logDir = path.join(__dirname, '../logs');
    this.ensureLogDirectory();
  }

  private ensureLogDirectory() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  private formatMessage(level: LogLevel, message: string, meta?: any): string {
    const timestamp = new Date().toISOString();
    const metaString = meta ? ` | Meta: ${JSON.stringify(meta)}` : '';
    return `[${timestamp}] ${level}: ${message}${metaString}\n`;
  }

  private writeToFile(filename: string, content: string) {
    const filePath = path.join(this.logDir, filename);
    fs.appendFileSync(filePath, content);
  }

  private log(level: LogLevel, message: string, meta?: any) {
    const formattedMessage = this.formatMessage(level, message, meta);
    
    // Console output
    console.log(formattedMessage.trim());
    
    // File output
    const today = new Date().toISOString().split('T')[0];
    this.writeToFile(`${today}.log`, formattedMessage);
    
    // Error-specific file
    if (level === LogLevel.ERROR) {
      this.writeToFile(`errors.log`, formattedMessage);
    }
  }

  error(message: string, meta?: any) {
    this.log(LogLevel.ERROR, message, meta);
  }

  warn(message: string, meta?: any) {
    this.log(LogLevel.WARN, message, meta);
  }

  info(message: string, meta?: any) {
    this.log(LogLevel.INFO, message, meta);
  }

  debug(message: string, meta?: any) {
    if (process.env.NODE_ENV === 'development') {
      this.log(LogLevel.DEBUG, message, meta);
    }
  }

  // Specific logging methods for different operations
  logAPIRequest(method: string, url: string, userId?: string, duration?: number) {
    this.info(`API Request: ${method} ${url}`, {
      userId,
      duration: duration ? `${duration}ms` : undefined
    });
  }

  logAuthEvent(event: string, userId: string, success: boolean, details?: any) {
    const level = success ? LogLevel.INFO : LogLevel.WARN;
    this.log(level, `Auth Event: ${event}`, {
      userId,
      success,
      ...details
    });
  }

  logDataProcessing(operation: string, userId: string, success: boolean, details?: any) {
    const level = success ? LogLevel.INFO : LogLevel.ERROR;
    this.log(level, `Data Processing: ${operation}`, {
      userId,
      success,
      ...details
    });
  }

  logResumeGeneration(userId: string, success: boolean, details?: any) {
    const level = success ? LogLevel.INFO : LogLevel.ERROR;
    this.log(level, 'Resume Generation', {
      userId,
      success,
      ...details
    });
  }

  logExternalAPI(service: string, operation: string, success: boolean, details?: any) {
    const level = success ? LogLevel.INFO : LogLevel.WARN;
    this.log(level, `External API: ${service} - ${operation}`, {
      success,
      ...details
    });
  }

  logDatabaseOperation(operation: string, collection: string, success: boolean, details?: any) {
    const level = success ? LogLevel.DEBUG : LogLevel.ERROR;
    this.log(level, `Database: ${operation} on ${collection}`, {
      success,
      ...details
    });
  }
}

export const logger = new Logger();