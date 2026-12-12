package com.aahm.video.repository;

import com.aahm.video.model.Video;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface VideoRepository extends JpaRepository<Video, Long> {
    List<Video> findAllByOrderByUploadedAtDesc();
    List<Video> findByCategoryIgnoreCaseOrderByUploadedAtDesc(String category);
    List<Video> findByTitleContainingIgnoreCaseOrChannelNameContainingIgnoreCaseOrderByUploadedAtDesc(String title, String channelName);
    List<Video> findByWatchLaterTrueOrderByUploadedAtDesc();
    List<Video> findBySubscribedTrueOrderByUploadedAtDesc();
}