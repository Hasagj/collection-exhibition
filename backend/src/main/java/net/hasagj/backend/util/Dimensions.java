package net.hasagj.backend.util;

import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.DecimalMin;

@Embeddable
public record Dimensions(
        @DecimalMin("80") float width,
        @DecimalMin("80") float height

) {
    public static Dimensions defaultValue(ElementType type) {
        switch (type) {
            case SHELF, GROUP -> {
                return new Dimensions(720F, 480F);
            }
            case CARD -> {
                return new Dimensions(200F, 320F);
            }
            case NOTE -> {
                return new Dimensions(320F, 200F);
            }
            default -> {
                return new Dimensions(256F, 256F);
            }
        }
    }

    public boolean isWiderThan(Dimensions dimensions) {
        return this.width > dimensions.width;
    }

    public boolean isHigherThan(Dimensions dimensions) {
        return this.height > dimensions.height;
    }

}
