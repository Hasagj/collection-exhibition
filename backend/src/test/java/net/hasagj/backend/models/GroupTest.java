package net.hasagj.backend.models;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

public class GroupTest {
    private Group group;
    private Group groupWithPhoto;

    @BeforeEach
    void setUp() {
        group = new Group();
        groupWithPhoto = new Group();
        groupWithPhoto.addPhoto(new Photo());
        for (int i = 0; i < 5; i++) {
            group.addCard(new Card(), i);
        }
    }

    @Test
    @DisplayName("When a photo is added to a group that has no photo, the group and photo should reference each other")
    void shouldAddPhoto_whenGroupHasNoPhoto() {
        Photo photo = new Photo();

        group.addPhoto(photo);

        assertThat(group.getPhoto()).isEqualTo(photo);
        assertThat(photo.getGroup()).isEqualTo(group);
    }

    @Test
    @DisplayName("When a photo is added to a group that already has a photo, the old photo should be detached and the new photo should be associated with the group")
    void shouldRefactorPhoto_whenGroupAlreadyHasPhoto() {
        Photo photo = new Photo();
        Photo initialPhoto = groupWithPhoto.getPhoto();

        groupWithPhoto.addPhoto(photo);

        assertThat(groupWithPhoto.getPhoto()).isEqualTo(photo);
        assertThat(photo.getGroup()).isEqualTo(groupWithPhoto);
        assertThat(initialPhoto.getGroup()).isNull();
    }

    @Test
    @DisplayName("When a photo is removed from a group, both sides of the relationship should be cleared")
    void shouldRemovePhoto_whenGroupHasPhoto() {
        Photo photo = groupWithPhoto.getPhoto();

        groupWithPhoto.removePhoto();

        assertThat(groupWithPhoto.getPhoto()).isNull();
        assertThat(photo.getGroup()).isNull();
    }

    @Test
    @DisplayName("When a group has no photo, removing a photo should return false")
    void shouldReturnFalse_whenGroupDoNotContainsPhotoToRemove() {
        boolean result = group.removePhoto();

        assertThat(result).isFalse();
    }

    @Test
    @DisplayName("When a card is inserted into the middle of the list, the order should remain sequential and the card's relationship with the group should be set")
    void shouldSaveOrderOfCards_whenAddingCardToMiddleOfList() {
        Card card = new Card();
        int position = 2;

        group.addCard(card, position);

        assertThat(group.getCards()).hasSize(6)
                .extracting(Card::getOrderInGroup)
                .containsExactly(0, 1, 2, 3, 4, 5);
        assertThat(card.getGroup()).isEqualTo(group);
        assertThat(card.getOrderInGroup()).isEqualTo(position);
        assertThat(group.getCard(position)).isEqualTo(card);
    }

    @Test
    @DisplayName("When a card is removed from the list, the order should remain sequential and the card's relationship with the group should be cleared")
    void shouldSaveOrderOfCards_whenCardRemovedFromList() {
        Card card = group.getCard(2);

        group.removeCard(card);

        assertThat(group.getCards()).hasSize(4)
                .extracting(Card::getOrderInGroup)
                .containsExactly(0, 1, 2, 3);
        assertThat(card.getGroup()).isNull();
        assertThat(card.getOrderInGroup()).isNull();
        assertThat(group.hasCard(card)).isFalse();
    }

    @Test
    @DisplayName("When the group does not contain the card to be removed, the method should return false and leave the list unchanged")
    void shouldReturnFalse_whenGroupDoNotContainsCardToRemove() {
        Card card = new Card();
        List<Card> initialList = group.getCards();

        boolean result = group.removeCard(card);

        assertThat(result).isFalse();
        assertThat(group.getCards()).containsExactlyElementsOf(initialList);
    }

    @Test
    @DisplayName("When the card to be added is null, the method should return false and leave the list unchanged")
    void shouldReturnFalse_whenCardIsNull() {
        List<Card> initialList = group.getCards();

        boolean result = group.addCard(null, 2);

        assertThat(result).isFalse();
        assertThat(group.getCards()).containsExactlyElementsOf(initialList);
    }

    @Test
    @DisplayName("When the position is null, the method should return false and leave the list unchanged")
    void shouldReturnFalse_whenPositionIsNull() {
        Card card = new Card();
        List<Card> initialList = group.getCards();

        boolean result = group.addCard(card, null);

        assertThat(result).isFalse();
        assertThat(group.getCards()).containsExactlyElementsOf(initialList);
    }

    @Test
    @DisplayName("When the position is negative, the method should return false and leave the list unchanged")
    void shouldReturnFalse_whenPositionIsNegative() {
        Card card = new Card();
        List<Card> initialList = group.getCards();

        boolean result = group.addCard(card, -1);

        assertThat(result).isFalse();
        assertThat(group.getCards()).containsExactlyElementsOf(initialList);
    }

    @Test
    @DisplayName("When the position is out of range, the method should return false and leave the list unchanged")
    void shouldReturnFalse_whenPositionIsOutOfRange() {
        Card card = new Card();
        List<Card> initialList = group.getCards();

        boolean result = group.addCard(card, Integer.MAX_VALUE);

        assertThat(result).isFalse();
        assertThat(group.getCards()).containsExactlyElementsOf(initialList);
    }
}
