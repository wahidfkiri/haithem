package oneTechFold.gestionStock.exception;

public class PermissionDeniedException extends RuntimeException {
    public PermissionDeniedException(String message) { super(message); }
    public PermissionDeniedException(String message, Throwable cause) { super(message, cause); }
    public String getErrorCode() { return ErrorCode.ACCESS_DENIED.name(); }
}
