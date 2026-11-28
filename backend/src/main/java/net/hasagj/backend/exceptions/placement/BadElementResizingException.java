package net.hasagj.backend.exceptions.placement;

import net.hasagj.backend.exceptions.BadArgumentException;
import net.hasagj.backend.util.Dimensions;

public class BadElementResizingException extends BadArgumentException {
    public BadElementResizingException(Dimensions dimensions) {
        super(String.format(
                        "Cannot create element with dimensions (width: %s, height: %s)",
                        dimensions.width(),
                        dimensions.height()
                )
        );
    }

    public BadElementResizingException(Long elementId, Dimensions dimensions) {
        super(String.format(
                "Cannot apply resizing (width: %s, height: %s) to element (ID: %s)",
                dimensions.width(),
                dimensions.height(),
                elementId
                )
        );
    }
}
