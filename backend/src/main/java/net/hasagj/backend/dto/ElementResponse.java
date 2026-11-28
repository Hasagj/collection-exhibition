package net.hasagj.backend.dto;

import net.hasagj.backend.models.Element;

public record ElementResponse(
        Long id,
        String name,
        String description,
        String type,
        Long collectionId
) {
    public static ElementResponse from(Element element) {
        return new ElementResponse(
                element.getId(),
                element.getName(),
                element.getDescription(),
                element.getType().name(),
                element.getCollection().getId()
        );
    }
}
