package net.hasagj.backend.exceptions.photo;

import net.hasagj.backend.exceptions.BadArgumentException;

public class PhotoAddingException extends BadArgumentException {
    public PhotoAddingException(Long id, Long ownerId) {
        super("Cannot add selected photo (ID: \"" + id + "\"), cause it's owned by other card (ID: " + ownerId + ")");
    }
}
