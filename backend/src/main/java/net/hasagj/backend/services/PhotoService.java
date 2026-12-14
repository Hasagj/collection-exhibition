package net.hasagj.backend.services;

import net.hasagj.backend.dto.PhotoDto;
import net.hasagj.backend.exceptions.collection.CollectionNotFoundException;
import net.hasagj.backend.exceptions.photo.PhotoNotFoundException;
import net.hasagj.backend.exceptions.storage.StorageException;
import net.hasagj.backend.models.Collection;
import net.hasagj.backend.models.Photo;
import net.hasagj.backend.repositories.CollectionRepository;
import net.hasagj.backend.repositories.PhotoRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class PhotoService {
    private final PhotoRepository photoRepository;
    private final CollectionRepository collectionRepository;
    private final FileStorageService storageService;
    private final TransactionTemplate transactionTemplate;

    private static final Logger LOGGER = LoggerFactory.getLogger(PhotoService.class);

    public PhotoService(
            PhotoRepository photoRepository,
            CollectionRepository collectionRepository,
            FileStorageService storageService, TransactionTemplate transactionTemplate
    ) {
        this.photoRepository = photoRepository;
        this.collectionRepository = collectionRepository;
        this.storageService = storageService;
        this.transactionTemplate = transactionTemplate;
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public PhotoDto.SimpleResponse upload(Long collectionId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new StorageException("File must not be empty");
        }

        if (!collectionRepository.existsById(collectionId)) {
            throw new CollectionNotFoundException(collectionId);
        }

        Path stagingFilePath = storageService.saveToStaging(file);
        Path[] movedFileHolder = new Path[1];

        try {
            String validExtension = storageService.validateAndGetExtension(stagingFilePath);

            Photo savedPhoto = transactionTemplate.execute(status -> {
                Collection collection = collectionRepository.findById(collectionId)
                        .orElseThrow(() -> new CollectionNotFoundException(collectionId));

                Photo photo = new Photo("pending/" + UUID.randomUUID(), collection);
                photo = photoRepository.saveAndFlush(photo);

                String relativePath = storageService.buildRelativePhotoPath(
                        collectionId,
                        file.getOriginalFilename(),
                        photo.getId(),
                        validExtension
                );

                movedFileHolder[0] = storageService.moveAtomically(stagingFilePath, relativePath);

                photo.setPath(relativePath);
                return photo;
            });

            LOGGER.info("Photo id={} successfully uploaded to collection id={}", savedPhoto.getId(), collectionId);
            return PhotoDto.SimpleResponse.from(savedPhoto);

        } catch (Exception ex) {
            LOGGER.error("Error due uploading photo id={}, rollback", collectionId, ex);
            storageService.deleteQuietly(stagingFilePath);
            storageService.deleteQuietly(movedFileHolder[0]);
            throw ex;
        }
    }

    public List<PhotoDto.SimpleResponse> getAll(Long collectionId) {
        return photoRepository.findAllByCollectionId(collectionId).stream().map(PhotoDto.SimpleResponse::from).toList();
    }

    public PhotoDto.Response get(Long id, Long collectionId) {
        return PhotoDto.Response.from(this.find(id, collectionId));
    }

    public Path getFilePath(Long id, Long collectionId) {
        Photo photo = photoRepository.findByIdAndCollectionId(id, collectionId)
                .orElseThrow(() -> new PhotoNotFoundException(id));

        return storageService.resolveSafePath(photo.getPath());
    }


    @Transactional
    public PhotoDto.SimpleResponse delete(Long id, Long collectionId) {
        Photo photo = photoRepository.findByIdAndCollectionId(id, collectionId)
                .orElseThrow(() -> new PhotoNotFoundException(id));

        Path fileToDelete = storageService.resolveSafePath(photo.getPath());

        PhotoDto.SimpleResponse response = PhotoDto.SimpleResponse.from(photo);

        photoRepository.delete(photo);

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                storageService.deleteQuietly(fileToDelete);
                LOGGER.info("Photo ID={} and file {} successfully deleted", id, fileToDelete);
            }
        });

        return response;
    }


    private Photo find(Long id, Long collectionId) {
        return photoRepository.findByIdAndCollectionId(id, collectionId).orElseThrow(() ->
                new PhotoNotFoundException(id));
    }
}
