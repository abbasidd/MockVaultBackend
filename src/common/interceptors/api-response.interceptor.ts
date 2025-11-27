import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  HttpStatus,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

// 1. The interface for our standard output structure
export interface StandardResponse<T> {
  success: boolean;
  message: string;
  data?: T;
}

/**
 * Interface to represent a data object that is expected to contain a 'message' property.
 * This is used to avoid casting to 'any' when checking and destructuring the message.
 */
interface MessagePayload {
  message: string;
  // We use 'unknown' instead of 'any' for other properties to maintain better strictness
  [key: string]: unknown;
}

@Injectable()
export class ApiResponseInterceptor<T>
  implements NestInterceptor<T, StandardResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<StandardResponse<T>> {
    const httpContext = context.switchToHttp();
    const response = httpContext.getResponse();

    // The 'next.handle()' returns the result from the route handler
    return next.handle().pipe(
      map((data: T) => {
        const statusCode = response.statusCode;
        let message = '';
        // Use 'unknown' for the temporary variable to avoid 'any'
        let finalData: T | unknown = data;

        // Check if data is an object and contains the 'message' key.
        const hasCustomMessage =
          data && typeof data === 'object' && 'message' in data;

        if (hasCustomMessage) {
          // --- THIS IS THE LINE YOU ASKED FOR ---
          // Type cast the data to the MessagePayload structure (now possible since we checked 'message' in 'data').
          // Using 'unknown as MessagePayload' is much safer than 'as any'.
          const dataWithMessage = data as unknown as MessagePayload;

          // If a custom message exists, use it for the top-level response message
          message = dataWithMessage.message;

          // 3. Clean-up: Create the final data payload by removing the 'message' property.
          // We use simple object destructuring on the specifically typed object.
          const { message: _, ...rest } = dataWithMessage;

          // Assign the 'rest' properties back to the expected generic type T.
          finalData = rest as T;
        } else {
          // If no custom message is provided, use a default based on the status code
          message =
            statusCode === HttpStatus.CREATED ? 'Resource created' : 'Success';
          // Use the original data as is
          finalData = data;
        }

        // 4. Return the standardized response structure
        return {
          success: true,
          message: message,
          data: finalData as T, // Final cast to ensure the return type is correct
        };
      }),
    );
  }
}
