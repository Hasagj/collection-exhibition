package net.hasagj.backend.util;

import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.DecimalMin;

@Embeddable
public record Coordinates(
        @DecimalMin("0.0") float x,
        @DecimalMin("0.0") float y
) {
    public static Coordinates zero() {
        return new Coordinates(0F, 0F);
    }

    public static Coordinates center(Dimensions dimensions) {
        return new Coordinates(dimensions.width() * 0.5F, dimensions.height() * 0.5F);
    }
}
