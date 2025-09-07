import { logger } from './logger';

export interface RetryOptions {
  maxAttempts: number;
  delay: number;
  backoffMultiplier?: number;
  maxDelay?: number;
}

export class RetryHandler {
  static async withRetry<T>(
    operation: () => Promise<T>,
    options: RetryOptions,
    operationName: string = 'Operation'
  ): Promise<T> {
    const {
      maxAttempts,
      delay,
      backoffMultiplier = 2,
      maxDelay = 30000
    } = options;

    let lastError: Error;
    let currentDelay = delay;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        logger.debug(`${operationName} attempt ${attempt}/${maxAttempts}`);
        const result = await operation();
        
        if (attempt > 1) {
          logger.info(`${operationName} succeeded on attempt ${attempt}`);
        }
        
        return result;
      } catch (error) {
        lastError = error as Error;
        
        logger.warn(`${operationName} failed on attempt ${attempt}`, {
          error: lastError.message,
          attempt,
          maxAttempts
        });

        if (attempt === maxAttempts) {
          logger.error(`${operationName} failed after ${maxAttempts} attempts`, {
            error: lastError.message,
            stack: lastError.stack
          });
          break;
        }

        // Wait before retrying
        await this.delay(currentDelay);
        
        // Increase delay for next attempt
        currentDelay = Math.min(currentDelay * backoffMultiplier, maxDelay);
      }
    }

    throw lastError!;
  }

  private static delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Predefined retry configurations
  static readonly configs = {
    // For external API calls
    externalAPI: {
      maxAttempts: 3,
      delay: 1000,
      backoffMultiplier: 2,
      maxDelay: 10000
    },

    // For database operations
    database: {
      maxAttempts: 3,
      delay: 500,
      backoffMultiplier: 2,
      maxDelay: 5000
    },

    // For AI service calls
    aiService: {
      maxAttempts: 2,
      delay: 5000,
      backoffMultiplier: 2,
      maxDelay: 20000
    },

    // For PDF generation
    pdfGeneration: {
      maxAttempts: 2,
      delay: 2000,
      backoffMultiplier: 1.5,
      maxDelay: 10000
    }
  };
}

// Circuit breaker implementation
export class CircuitBreaker {
  private failures: number = 0;
  private lastFailureTime: number = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';

  constructor(
    private failureThreshold: number = 5,
    private recoveryTimeout: number = 60000 // 1 minute
  ) {}

  async execute<T>(operation: () => Promise<T>, operationName: string = 'Operation'): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > this.recoveryTimeout) {
        this.state = 'HALF_OPEN';
        logger.info(`Circuit breaker for ${operationName} moving to HALF_OPEN state`);
      } else {
        logger.warn(`Circuit breaker for ${operationName} is OPEN, rejecting request`);
        throw new Error(`Circuit breaker is OPEN for ${operationName}`);
      }
    }

    try {
      const result = await operation();
      
      if (this.state === 'HALF_OPEN') {
        this.reset();
        logger.info(`Circuit breaker for ${operationName} reset to CLOSED state`);
      }
      
      return result;
    } catch (error) {
      this.recordFailure();
      
      if (this.failures >= this.failureThreshold) {
        this.state = 'OPEN';
        this.lastFailureTime = Date.now();
        logger.error(`Circuit breaker for ${operationName} opened due to ${this.failures} failures`);
      }
      
      throw error;
    }
  }

  private recordFailure() {
    this.failures++;
  }

  private reset() {
    this.failures = 0;
    this.state = 'CLOSED';
  }

  getState() {
    return {
      state: this.state,
      failures: this.failures,
      lastFailureTime: this.lastFailureTime
    };
  }
}

// Global circuit breakers for different services
export const circuitBreakers = {
  github: new CircuitBreaker(3, 30000),
  linkedin: new CircuitBreaker(3, 30000),
  huggingFace: new CircuitBreaker(2, 60000),
  database: new CircuitBreaker(5, 30000)
};