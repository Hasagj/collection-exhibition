package net.hasagj.backend.exceptions;

import net.hasagj.backend.dto.ExceptionResponse;
import net.hasagj.backend.exceptions.storage.StorageException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.stream.Collectors;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger LOGGER = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ExceptionResponse> handleResourceNotFound(ResourceNotFoundException e) {
        LOGGER.error("Resource is not found ", e);
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(
                new ExceptionResponse(
                404,
                e.getMessage(),
                LocalDateTime.now()
                )
        );
    }

    @ExceptionHandler(BadArgumentException.class)
    public ResponseEntity<ExceptionResponse> handleBadArgument(BadArgumentException e) {
        LOGGER.error("Bad argument ", e);
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(
                new ExceptionResponse(
                        400,
                        e.getMessage(),
                        LocalDateTime.now()
                )
        );
    }

    @ExceptionHandler(BadStateException.class)
    public ResponseEntity<ExceptionResponse> handleBadState(BadStateException e) {
        LOGGER.error("Unprocessable content ", e);
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_CONTENT).body(
                new ExceptionResponse(
                        422,
                        e.getMessage(),
                        LocalDateTime.now()
                )
        );
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ExceptionResponse> handleValidationExceptions(MethodArgumentNotValidException e) {
        String message = e.getBindingResult().getFieldErrors().stream()
                .map(error -> error.getField() + ": " + error.getDefaultMessage())
                .collect(Collectors.joining("; "));
        LOGGER.error("Validation is not passed ", e);
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(
                new ExceptionResponse(
                        400,
                        message,
                        LocalDateTime.now()
                )
        );
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ExceptionResponse> handleMaxUploadSize(MaxUploadSizeExceededException e) {
        LOGGER.warn("Uploaded file exceeds maximum allowed size", e);
        return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE).body(
                new ExceptionResponse(
                        413,
                        "Uploaded file exceeds maximum allowed size",
                        LocalDateTime.now()
                )
        );
    }

    @ExceptionHandler(MissingServletRequestPartException.class)
    public ResponseEntity<ExceptionResponse> handleMissingPart(MissingServletRequestPartException e) {
        LOGGER.warn("Missing request part: {}", e.getRequestPartName());
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(
                new ExceptionResponse(
                        400,
                        "Missing request part: " + e.getRequestPartName(),
                        LocalDateTime.now()
                )
        );
    }

    @ExceptionHandler({StorageException.class, IOException.class})
    public ResponseEntity<ExceptionResponse> handleStorageException(Exception e) {
        LOGGER.error("File storage internal error", e);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                new ExceptionResponse(
                        500,
                        "File storage internal error",
                        LocalDateTime.now()
                )
        );
    }


}
