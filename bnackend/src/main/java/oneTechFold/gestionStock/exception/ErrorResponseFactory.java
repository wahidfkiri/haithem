package oneTechFold.gestionStock.exception;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public final class ErrorResponseFactory {
    private ErrorResponseFactory() {}

    public static ErrorResponse from(Exception ex, HttpStatus status, HttpServletRequest request, ErrorCode errorCode, Map<String, String> details, String correlationId) {
        String effectiveCorrelationId = (correlationId != null && !correlationId.isBlank())
                ? correlationId
                : request != null ? request.getHeader("X-Correlation-Id") : null;
        if (effectiveCorrelationId == null || effectiveCorrelationId.isBlank()) {
            effectiveCorrelationId = UUID.randomUUID().toString();
        }
        return ErrorResponse.builder()
                .timestamp(Instant.now())
                .status(status.value())
                .error(status.getReasonPhrase())
                .message(ex.getMessage())
                .path(request != null ? request.getRequestURI() : null)
                .method(request != null ? request.getMethod() : null)
                .correlationId(effectiveCorrelationId)
                .errorCode(errorCode != null ? errorCode.name() : ErrorCode.GENERIC_ERROR.name())
                .details(details)
                .build();
    }
}
