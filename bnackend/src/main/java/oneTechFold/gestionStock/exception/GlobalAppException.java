package oneTechFold.gestionStock.exception;

import org.springframework.http.HttpStatus;

public class GlobalAppException extends RuntimeException {
    private final ErrorCode errorCode;
    private final HttpStatus httpStatus;

    public GlobalAppException(String message) { this(message, null, null, HttpStatus.INTERNAL_SERVER_ERROR); }
    public GlobalAppException(String message, Throwable cause) { this(message, cause, null, HttpStatus.INTERNAL_SERVER_ERROR); }
    public GlobalAppException(String message, ErrorCode errorCode, HttpStatus status) { this(message, null, errorCode, status); }
    public GlobalAppException(String message, Throwable cause, ErrorCode errorCode, HttpStatus status) {
        super(message, cause);
        this.errorCode = errorCode;
        this.httpStatus = status;
    }
    public ErrorCode getErrorCode() { return errorCode; }
    public HttpStatus getHttpStatus() { return httpStatus; }
}
