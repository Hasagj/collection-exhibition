package net.hasagj.backend.exceptions.placement;

import net.hasagj.backend.exceptions.BadArgumentException;
import net.hasagj.backend.util.Coordinates;
import net.hasagj.backend.util.Dimensions;

public class BadElementMovingException extends BadArgumentException {
    public BadElementMovingException(Coordinates coordinates, Dimensions bounds) {
        super(String.format(
                        "Coordinates (%s; %s) of creating element is out of bounds (width: %s, height: %s)",
                        coordinates.x(),
                        coordinates.y(),
                        bounds.width(),
                        bounds.height()
                )
        );
    }

    public BadElementMovingException(Long elementId, Coordinates coordinates, Dimensions bounds) {
        super(String.format(
                "Coordinates (%s; %s) of element (ID: %s) is out of bounds (width: %s, height: %s)",
                coordinates.x(),
                coordinates.y(),
                elementId,
                bounds.width(),
                bounds.height()
                )
        );
    }
}
