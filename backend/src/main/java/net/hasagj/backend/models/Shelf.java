package net.hasagj.backend.models;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.OneToMany;
import net.hasagj.backend.util.Coordinates;
import net.hasagj.backend.util.Dimensions;
import net.hasagj.backend.util.ElementType;

import java.util.ArrayList;
import java.util.List;

@Entity
public class Shelf extends Element {
    @OneToMany(mappedBy = "shelf", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<ElementPlacement> innerPlacements = new ArrayList<>();

    protected Shelf() {}

    public Shelf(String name, String description, Collection collection, Shelf shelf, Coordinates coordinates, Dimensions dimensions) {
        super(name, description, collection, shelf, coordinates, dimensions);
    }

    @Override
    public ElementType getType() {
        return this.isRoot() ? ElementType.ROOT_SHELF :ElementType.SHELF;
    }

    public static Shelf createRoot(Collection collection) {
        Shelf root = new Shelf();
        root.setName("Root");
        root.setDescription("This is the root shelf");
        root.setCollection(collection);
        collection.setRootShelf(root);
        return root;
    }

    public boolean isRoot() {
        return this.equals(this.getCollection().getRootShelf());
    }

    public List<ElementPlacement> getInnerPlacements() { return new ArrayList<>(this.innerPlacements); }

    public boolean hasPlacement(ElementPlacement placement) { return this.getInnerPlacements().contains(placement); }

    public ElementPlacement getInnerPlacement(int index) {
        return index < 0 || this.innerPlacements.size() <= index
                ? null
                : this.innerPlacements.get(index);
    }
    public void addPlacement(ElementPlacement placement) {
        this.innerPlacements.add(placement);
        placement.setShelf(this);
    }
    public boolean removePlacement(ElementPlacement placement) {
        if (!this.hasPlacement(placement)) return false;
        placement.setShelf(null);
        this.innerPlacements.remove(placement);
        return true;
    }

}
