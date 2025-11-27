import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger, // Use built-in NestJS Logger
} from '@nestjs/common';
import { Request, Response } from 'express';

// Define a type for the standardized error response
interface ApiErrorResponse {
  success: false;
  message: string;
  errors: { type: string; detail: string }[];
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const errorResponse: ApiErrorResponse = {
      success: false,
      message: 'An unexpected error occurred',
      errors: [],
    };

    if (exception instanceof HttpException) {
      const httpExceptionResponse = exception.getResponse();

      // Determine the primary message and structured errors
      if (typeof httpExceptionResponse === 'string') {
        errorResponse.message = httpExceptionResponse;
        errorResponse.errors.push({
          type: exception.name,
          detail: httpExceptionResponse,
        });
      } else if (Array.isArray((httpExceptionResponse as any).message)) {
        // Handle NestJS Validation Pipe errors (array of messages)
        errorResponse.message = 'Validation failed';
        const validationDetails = (httpExceptionResponse as any).message;
        validationDetails.forEach((detail) => {
          errorResponse.errors.push({ type: 'ValidationError', detail });
        });
      } else {
        // Handle generic HttpException objects
        errorResponse.message =
          (httpExceptionResponse as any).message || exception.name;
        errorResponse.errors.push({
          type: exception.name,
          detail: errorResponse.message,
        });
      }
    } else {
      // Log generic errors that are not HttpExceptions
      this.logger.error(
        `Catching a non-HTTP exception on path ${request.url}`,
        exception,
      );
      errorResponse.errors.push({
        type: 'InternalServerError',
        detail: errorResponse.message,
      });
    }

    // Set the HTTP response status code and send the standardized JSON
    response.status(status).json(errorResponse);
  }
}
