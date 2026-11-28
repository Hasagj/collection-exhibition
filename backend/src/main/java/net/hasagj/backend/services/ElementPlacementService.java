package net.hasagj.backend.services;

import net.hasagj.backend.exceptions.placement.BadElementMovingException;
import net.hasagj.backend.exceptions.placement.BadElementResizingException;
import net.hasagj.backend.exceptions.placement.BadShelfSwappingException;
import net.hasagj.backend.exceptions.shelf.RootShelfUpdateException;
import net.hasagj.backend.models.Element;
import net.hasagj.backend.models.ElementPlacement;
import net.hasagj.backend.models.Shelf;
import net.hasagj.backend.util.Coordinates;
import net.hasagj.backend.util.Dimensions;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ElementPlacementService {

    public ElementPlacementService() { }

    @Transactional
    protected ElementPlacement update(Element element, Shelf newShelf, Coordinates coordinates, Dimensions dimensions) {
        if (element instanceof Shelf root && root.isRoot()) {
            throw new RootShelfUpdateException(element.getId(), element.getCollection().getId());
        }

        ElementPlacement placement = element.getPlacement();

        if (newShelf != null) this.swapShelf(placement, newShelf);

        if (dimensions != null) this.resize(placement, dimensions);

        if (!placement.getShelf().isRoot()
                && (placement.getDimensions().isWiderThan(placement.getShelf().getPlacement().getDimensions())
                || placement.getDimensions().isHigherThan(placement.getShelf().getPlacement().getDimensions()))) {
            throw new BadShelfSwappingException(element.getId(), placement.getShelf().getId());
        }

        if (coordinates != null) {
            this.move(placement, coordinates);
        } else if (dimensions != null) {
            this.move(placement, placement.getCoordinates());
        }

        return placement;
    }

    private void resize(ElementPlacement placement, Dimensions dimensions) {
        Element element = placement.getElement();

        if (element instanceof Shelf shelf &&
                shelf.getInnerPlacements().stream().anyMatch(innerPlacement ->
                        innerPlacement.getCoordinates().x() + innerPlacement.getDimensions().width() > dimensions.width()
                                || innerPlacement.getCoordinates().y() + innerPlacement.getDimensions().height() > dimensions.height())) {
            throw new BadElementResizingException(element.getId(), dimensions);
        }

        float newWidth;
        float newHeight;
        Shelf currentShelf = placement.getShelf();

        if (currentShelf.isRoot()) {
            newWidth = dimensions.width();
            newHeight = dimensions.height();
        } else {
            Dimensions shelfDimensions = currentShelf.getPlacement().getDimensions();
            newWidth = Math.min(dimensions.width(), shelfDimensions.width());
            newHeight = Math.min(dimensions.height(), shelfDimensions.height());
            if (element instanceof Shelf shelf &&
                    shelf.getInnerPlacements().stream().anyMatch(innerPlacement ->
                            innerPlacement.getCoordinates().x() + innerPlacement.getDimensions().width() > newWidth
                                    || innerPlacement.getCoordinates().y() + innerPlacement.getDimensions().height() > newHeight)) {
                throw new BadElementResizingException(element.getId(), dimensions);
            }
        }

        placement.setDimensions(new Dimensions(newWidth, newHeight));
    }

    private void move(ElementPlacement placement, Coordinates coordinates) {
        Element element = placement.getElement();
        Dimensions currentDimensions = placement.getDimensions();
        Shelf currentShelf = placement.getShelf();

        if (!currentShelf.isRoot()) {
            Dimensions shelfDimensions = currentShelf.getPlacement().getDimensions();

            boolean outOfBounds = coordinates.x() + currentDimensions.width() > shelfDimensions.width()
                    || coordinates.y() + currentDimensions.height() > shelfDimensions.height();

            if (outOfBounds) {
                throw new BadElementMovingException(element.getId(), coordinates, shelfDimensions);
            }
        }

        placement.setCoordinates(coordinates);
    }

    private void swapShelf(ElementPlacement placement, Shelf newShelf) {
        Element element = placement.getElement();
        Shelf currentShelf = placement.getShelf();

        if (newShelf.equals(currentShelf) ||
                (element instanceof Shelf shelf && !newShelf.isRoot() && newShelf.equals(shelf))) {
            throw new BadShelfSwappingException(element.getId(), newShelf.getId());
        }

        Shelf validate = newShelf;
        while (validate.getPlacement() != null &&
                validate.getPlacement().getShelf() != null) {
            validate = validate.getPlacement().getShelf();
            if (element instanceof Shelf shelf && shelf.equals(validate)) {
                throw new BadShelfSwappingException(element.getId(), newShelf.getId());
            }
        }

        currentShelf.removePlacement(currentShelf.getInnerPlacements().indexOf(placement));
        placement.setCoordinates(Coordinates.zero());
        newShelf.addPlacement(placement);
    }
}
