package net.hasagj.backend.exceptions;

public abstract class BadStateException extends IllegalStateException {
    public BadStateException(String message) {
        super(message);
    }
}
