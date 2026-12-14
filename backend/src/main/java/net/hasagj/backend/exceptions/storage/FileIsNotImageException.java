package net.hasagj.backend.exceptions.storage;

public class FileIsNotImageException extends RuntimeException {
    public FileIsNotImageException() {
        super("Uploaded file is not image");
    }
}
