package oneTechFold.gestionStock.exception;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.NoHandlerFoundException;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleNotFound(ResourceNotFoundException ex, HttpServletRequest request) {
        return build(ex, HttpStatus.NOT_FOUND, request, ErrorCode.RESOURCE_NOT_FOUND, null);
    }

    @ExceptionHandler({InvalidRequestException.class, MethodArgumentNotValidException.class, ConstraintViolationException.class})
    public ResponseEntity<ErrorResponse> handleBadRequest(Exception ex, HttpServletRequest request) {
        Map<String, String> details = new HashMap<>();
        if (ex instanceof MethodArgumentNotValidException manv) {
            for (FieldError fe : manv.getBindingResult().getFieldErrors()) {
                details.put(fe.getField(), fe.getDefaultMessage());
            }
        } else if (ex instanceof ConstraintViolationException cve) {
            cve.getConstraintViolations().forEach(v -> details.put(v.getPropertyPath().toString(), v.getMessage()));
        }
        return build(ex, HttpStatus.BAD_REQUEST, request, ErrorCode.INVALID_REQUEST, details);
    }

    @ExceptionHandler({MethodArgumentTypeMismatchException.class, HttpMessageNotReadableException.class, MissingServletRequestParameterException.class})
    public ResponseEntity<ErrorResponse> handleTypeIssues(Exception ex, HttpServletRequest request) {
        return build(ex, HttpStatus.BAD_REQUEST, request, ErrorCode.INVALID_REQUEST, null);
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ErrorResponse> handleConflict(ConflictException ex, HttpServletRequest request) {
        return build(ex, HttpStatus.CONFLICT, request, ErrorCode.CONFLICT, null);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> handleDataIntegrity(DataIntegrityViolationException ex, HttpServletRequest request) {
        return build(ex, HttpStatus.CONFLICT, request, ErrorCode.DATA_INTEGRITY_VIOLATION, null);
    }

    @ExceptionHandler({PermissionDeniedException.class, AccessDeniedException.class})
    public ResponseEntity<ErrorResponse> handleAccessDenied(Exception ex, HttpServletRequest request) {
        return build(ex, HttpStatus.FORBIDDEN, request, ErrorCode.ACCESS_DENIED, null);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorResponse> handleMaxUpload(MaxUploadSizeExceededException ex, HttpServletRequest request) {
        return build(ex, HttpStatus.PAYLOAD_TOO_LARGE, request, ErrorCode.MAX_UPLOAD_SIZE_EXCEEDED, null);
    }

    @ExceptionHandler(NoHandlerFoundException.class)
    public ResponseEntity<ErrorResponse> handleNoHandler(NoHandlerFoundException ex, HttpServletRequest request) {
        return build(ex, HttpStatus.NOT_FOUND, request, ErrorCode.RESOURCE_NOT_FOUND, null);
    }

    @ExceptionHandler(GlobalAppException.class)
    public ResponseEntity<ErrorResponse> handleGlobalApp(GlobalAppException ex, HttpServletRequest request) {
        HttpStatus status = ex.getHttpStatus() != null ? ex.getHttpStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
        ErrorCode code = ex.getErrorCode() != null ? ex.getErrorCode() : ErrorCode.GENERIC_ERROR;
        return build(ex, status, request, code, null);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleGeneric(Exception ex, HttpServletRequest request) {
        return build(ex, HttpStatus.INTERNAL_SERVER_ERROR, request, ErrorCode.GENERIC_ERROR, null);
    }

    private ResponseEntity<ErrorResponse> build(Exception ex,
                                                HttpStatus status,
                                                HttpServletRequest request,
                                                ErrorCode errorCode,
                                                Map<String, String> details) {
        String correlationId = request.getHeader("X-Correlation-Id");
        if (correlationId == null || correlationId.isBlank()) {
            correlationId = UUID.randomUUID().toString();
        }
        ErrorResponse body = ErrorResponseFactory.from(ex, status, request, errorCode, details, correlationId);
        log.error("[{}] {} {} | code={} | correlationId={} | msg={}", status.value(), request.getMethod(), request.getRequestURI(), errorCode, correlationId, ex.getMessage(), ex);
        return ResponseEntity.status(status).body(body);
    }
}
