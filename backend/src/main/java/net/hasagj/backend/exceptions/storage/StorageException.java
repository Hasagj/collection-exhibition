package net.hasagj.backend.exceptions.storage;

import net.hasagj.backend.exceptions.BadStateException;

public class StorageException extends BadStateException {
    public StorageException(String message) {
        super(message);
    }
}
