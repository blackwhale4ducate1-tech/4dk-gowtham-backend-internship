import winston from 'winston';
import config from '../config/env.js';

const { combine, timestamp, printf, colorize, errors, json } = winston.format;

// Format for development log console printing
const devFormat = printf(({ level, message, timestamp, stack }) => {
  return `${timestamp} [${level}]: ${stack || message}`;
});

const logger = winston.createLogger({
  level: config.env === 'development' || config.env === 'test' ? 'debug' : 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    errors({ stack: true }),
    config.env === 'development' ? colorize() : json()
  ),
  transports: [
    new winston.transports.Console({
      format: config.env === 'development' 
        ? combine(colorize(), devFormat)
        : combine(timestamp(), json()),
      stderrLevels: ['error'],
    }),
  ],
});

export default logger;
