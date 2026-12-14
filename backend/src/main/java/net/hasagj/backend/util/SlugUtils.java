package net.hasagj.backend.util;

import com.ibm.icu.text.Transliterator;
import java.nio.file.Paths;
import java.util.Locale;
import java.util.UUID;

public final class SlugUtils {

    private static final Transliterator TRANSLITERATOR =
            Transliterator.getInstance("Any-Latin; Latin-ASCII");

    private SlugUtils() {}

    public static String sanitizeBaseName(String originalFilename) {
        if (originalFilename == null || originalFilename.isBlank()) {
            return "photo";
        }

        String fileNameOnly = Paths.get(originalFilename).getFileName().toString();

        int lastDotIndex = fileNameOnly.lastIndexOf('.');
        String baseName = (lastDotIndex > 0)
                ? fileNameOnly.substring(0, lastDotIndex)
                : fileNameOnly;

        String latin = TRANSLITERATOR.transliterate(baseName).toLowerCase(Locale.ROOT);

        String slug = latin.replaceAll("[^a-z0-9]+", "-");

        slug = slug.replaceAll("^-+|-+$", "");

        if (slug.length() > 50) {
            slug = slug.substring(0, 50).replaceAll("-+$", "");
        }

        return slug.isEmpty() ? "photo_" + UUID.randomUUID() : slug + "_" + UUID.randomUUID();
    }
}
