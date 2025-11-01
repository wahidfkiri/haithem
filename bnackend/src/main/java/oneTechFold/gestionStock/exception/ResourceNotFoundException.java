package oneTechFold.gestionStock.exception;

public class ResourceNotFoundException extends RuntimeException {
    public ResourceNotFoundException(String message) { super(message); }
    public ResourceNotFoundException(String message, Throwable cause) { super(message, cause); }
    public String getErrorCode() { return ErrorCode.RESOURCE_NOT_FOUND.name(); }
}
