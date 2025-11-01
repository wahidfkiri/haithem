package oneTechFold.gestionStock.exception;

public class InvalidRequestException extends RuntimeException {
    public InvalidRequestException(String message) { super(message); }
    public InvalidRequestException(String message, Throwable cause) { super(message, cause); }
    public String getErrorCode() { return ErrorCode.INVALID_REQUEST.name(); }
}
