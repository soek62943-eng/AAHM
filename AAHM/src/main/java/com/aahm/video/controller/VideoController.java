package com.aahm.video.controller;

import com.aahm.video.model.Comment;
import com.aahm.video.model.Video;
import com.aahm.video.repository.VideoRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.UrlResource;
import org.springframework.core.io.support.ResourceRegion;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/videos")
@CrossOrigin(origins = "*")
public class VideoController {

    private final VideoRepository videoRepository;

    @Value("${aahm.storage.location}")
    private String storageLocation;

    private Path rootLocation;

    public VideoController(VideoRepository videoRepository) {
        this.videoRepository = videoRepository;
    }

    @PostConstruct
    public void init() throws IOException {
        rootLocation = Paths.get(storageLocation);
        if (!Files.exists(rootLocation)) {
            Files.createDirectories(rootLocation);
        }
    }

    @GetMapping
    public List<Video> getAllVideos(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String filter) {
        if ("watchLater".equalsIgnoreCase(filter)) {
            return videoRepository.findByWatchLaterTrueOrderByUploadedAtDesc();
        }
        if ("subscribed".equalsIgnoreCase(filter)) {
            return videoRepository.findBySubscribedTrueOrderByUploadedAtDesc();
        }
        if (search != null && !search.trim().isEmpty()) {
            return videoRepository.findByTitleContainingIgnoreCaseOrChannelNameContainingIgnoreCaseOrderByUploadedAtDesc(search, search);
        }
        if (category != null && !category.equalsIgnoreCase("All") && !category.trim().isEmpty()) {
            return videoRepository.findByCategoryIgnoreCaseOrderByUploadedAtDesc(category);
        }
        return videoRepository.findAllByOrderByUploadedAtDesc();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Video> getVideoById(@PathVariable Long id) {
        return videoRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/upload")
    public ResponseEntity<?> uploadVideo(
            @RequestParam("title") String title,
            @RequestParam("description") String description,
            @RequestParam("channelName") String channelName,
            @RequestParam("category") String category,
            @RequestParam("file") MultipartFile file) {
        try {
            if (file.isEmpty()) {
                return ResponseEntity.badRequest().body("Video file is required");
            }
            String originalFilename = file.getOriginalFilename();
            String ext = (originalFilename != null && originalFilename.contains("."))
                    ? originalFilename.substring(originalFilename.lastIndexOf("."))
                    : ".mp4";
            String savedFileName = UUID.randomUUID() + ext;

            Files.copy(file.getInputStream(), rootLocation.resolve(savedFileName), StandardCopyOption.REPLACE_EXISTING);

            Video video = new Video();
            video.setTitle(title);
            video.setDescription(description);
            video.setChannelName(channelName.isBlank() ? "AAHM Creator" : channelName);
            video.setCategory(category.isBlank() ? "Technology" : category);
            video.setFileName(savedFileName);

            Video savedVideo = videoRepository.save(video);
            return ResponseEntity.ok(savedVideo);
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("Upload failed: " + e.getMessage());
        }
    }
    @GetMapping("/stream/{fileName}")
    public ResponseEntity<ResourceRegion> streamVideo(
            @PathVariable String fileName,
            @RequestHeader HttpHeaders headers) throws IOException {
        Path filePath = rootLocation.resolve(fileName);
        UrlResource videoResource = new UrlResource(filePath.toUri());

        if (!videoResource.exists()) {
            return ResponseEntity.notFound().build();
        }

        long contentLength = videoResource.contentLength();
        List<HttpRange> ranges = headers.getRange();
        ResourceRegion region;

        if (!ranges.isEmpty()) {
            HttpRange range = ranges.get(0);
            long start = range.getRangeStart(contentLength);
            long end = range.getRangeEnd(contentLength);
            long rangeLength = Math.min(1024L * 1024L * 2L, end - start + 1L);
            region = new ResourceRegion(videoResource, start, rangeLength);
        } else {
            long rangeLength = Math.min(1024L * 1024L * 2L, contentLength);
            region = new ResourceRegion(videoResource, 0L, rangeLength);
        }

        return ResponseEntity.status(HttpStatus.PARTIAL_CONTENT)
                .contentType(MediaTypeFactory.getMediaType(videoResource).orElse(MediaType.APPLICATION_OCTET_STREAM))
                .body(region);
    }

    @PostMapping("/{id}/view")
    public ResponseEntity<Video> incrementView(@PathVariable Long id) {
        return videoRepository.findById(id).map(video -> {
            video.setViews(video.getViews() + 1);
            return ResponseEntity.ok(videoRepository.save(video));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/like")
    public ResponseEntity<Video> toggleLike(@PathVariable Long id) {
        return videoRepository.findById(id).map(video -> {
            video.setLikes(video.getLikes() + 1);
            return ResponseEntity.ok(videoRepository.save(video));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/dislike")
    public ResponseEntity<Video> toggleDislike(@PathVariable Long id) {
        return videoRepository.findById(id).map(video -> {
            video.setDislikes(video.getDislikes() + 1);
            return ResponseEntity.ok(videoRepository.save(video));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/subscribe")
    public ResponseEntity<Video> toggleSubscribe(@PathVariable Long id) {
        return videoRepository.findById(id).map(video -> {
            video.setSubscribed(!video.isSubscribed());
            return ResponseEntity.ok(videoRepository.save(video));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/watch-later")
    public ResponseEntity<Video> toggleWatchLater(@PathVariable Long id) {
        return videoRepository.findById(id).map(video -> {
            video.setWatchLater(!video.isWatchLater());
            return ResponseEntity.ok(videoRepository.save(video));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/comments")
    public ResponseEntity<Video> addComment(@PathVariable Long id, @RequestBody Map<String, String> payload) {
        return videoRepository.findById(id).map(video -> {
            Comment comment = new Comment();
            comment.setAuthor(payload.getOrDefault("author", "AAHM User"));
            comment.setContent(payload.get("content"));
            comment.setVideo(video);
            video.getComments().add(0, comment);
            return ResponseEntity.ok(videoRepository.save(video));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteVideo(@PathVariable Long id) {
        return videoRepository.findById(id).map(video -> {
            try {
                Files.deleteIfExists(rootLocation.resolve(video.getFileName()));
            } catch (IOException ignored) {
            }
            videoRepository.delete(video);
            return ResponseEntity.ok().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}