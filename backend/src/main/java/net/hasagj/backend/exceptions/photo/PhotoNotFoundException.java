package net.hasagj.backend.exceptions.photo;

import net.hasagj.backend.exceptions.ResourceNotFoundException;

public class PhotoNotFoundException extends ResourceNotFoundException {
    public PhotoNotFoundException(Long id) {
        super("Photo Not Found, ID: \"" + id + "\"");
    }
    public PhotoNotFoundException() {
        super("Element do NOT contains any photo");
    }
}
