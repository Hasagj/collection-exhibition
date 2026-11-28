package net.hasagj.backend.exceptions.placement;

import net.hasagj.backend.exceptions.BadArgumentException;

public class BadShelfSwappingException extends BadArgumentException {
    public BadShelfSwappingException(Long elementId, Long shelfId) {
        super("Cannot put element (ID: " + elementId + ") inside shelf (ID: " + shelfId + ")");
    }
}
