const API_BASE = '/api/videos';
let currentVideo = null;
let allVideosCache = [];

document.addEventListener('DOMContentLoaded', () => {
    loadVideos();
    document.getElementById('menuToggle').addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('collapsed');
    });
});

async function loadVideos(queryParams = '') {
    try {
        const res = await fetch(${API_BASE}${queryParams});
        const videos = await res.json();
        allVideosCache = videos;
        renderVideoGrid(videos);
    } catch (err) {
        console.error('Failed to load videos:', err);
    }
}

function renderVideoGrid(videos) {
    const grid = document.getElementById('homeView');
    if (!videos || videos.length === 0) {
        grid.innerHTML = <p style="color: var(--text-secondary); grid-column: 1/-1; text-align:center; padding: 40px;">
            No videos found on AAHM yet. Click <strong>+ Upload Video</strong> to publish your first video!
        </p>;
        return;
    }

    grid.innerHTML = videos.map(v => 
        <div class="video-card" onclick="openWatchPage(${v.id})">
            <div class="thumb-preview">
                <video src="${API_BASE}/stream/${v.fileName}#t=1.0" preload="metadata" muted></video>
                <span class="badge-cat">${escapeHtml(v.category)}</span>
            </div>
            <div class="card-body">
                <div class="card-avatar">${escapeHtml(v.channelName.charAt(0).toUpperCase())}</div>
                <div class="card-info">
                    <h4>${escapeHtml(v.title)}</h4>
                    <p>${escapeHtml(v.channelName)}</p>
                    <p>${v.views} views • ${formatDate(v.uploadedAt)}</p>
                </div>
            </div>
        </div>
    ).join('');
}

async function openWatchPage(videoId) {
    try {
        await fetch(${API_BASE}/${videoId}/view, { method: 'POST' });
        const res = await fetch(${API_BASE}/${videoId});
        currentVideo = await res.json();

        document.getElementById('homeView').classList.add('hidden');
        document.getElementById('categoryBar').classList.add('hidden');
        document.getElementById('watchView').classList.remove('hidden');

        const player = document.getElementById('mainPlayer');
        player.src = ${API_BASE}/stream/${currentVideo.fileName};
        player.play();

        updateWatchUI(currentVideo);
        renderUpNext(videoId);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
        console.error('Error opening video:', err);
    }
}

function updateWatchUI(video) {
    document.getElementById('watchTitle').textContent = video.title;
    document.getElementById('watchChannelName').textContent = video.channelName;
    document.getElementById('watchChannelAvatar').textContent = video.channelName.charAt(0).toUpperCase();
    document.getElementById('watchViews').textContent = ${video.views} views • Uploaded ${formatDate(video.uploadedAt)};
    document.getElementById('watchCategory').textContent = #${video.category};
    document.getElementById('watchDescription').textContent = video.description || 'No description provided.';
    document.getElementById('likeCount').textContent = video.likes;
    document.getElementById('dislikeCount').textContent = video.dislikes;

    const subBtn = document.getElementById('subBtn');
    subBtn.textContent = video.subscribed ? 'Subscribed ✓' : 'Subscribe';
    subBtn.classList.toggle('subscribed', video.subscribed);

    const wlBtn = document.getElementById('watchLaterBtn');
    wlBtn.textContent = video.watchLater ? '✓ Saved' : '🕒 Save';

    renderComments(video.comments || []);
}

function renderUpNext(currentId) {
    const upNext = document.getElementById('upNextList');
    const others = allVideosCache.filter(v => v.id !== currentId);
    upNext.innerHTML = others.map(v => 
        <div class="up-next-card" onclick="openWatchPage(${v.id})">
            <video src="${API_BASE}/stream/${v.fileName}#t=1.0" preload="metadata" muted></video>
            <div>
                <h5 style="font-size: 0.9rem; margin-bottom: 4px;">${escapeHtml(v.title)}</h5>
                <p style="font-size: 0.78rem; color: var(--text-secondary);">${escapeHtml(v.channelName)}</p>
                <p style="font-size: 0.75rem; color: var(--text-secondary);">${v.views} views</p>
            </div>
        </div>
    ).join('');
}

function renderComments(comments) {
    document.getElementById('commentTotal').textContent = comments.length;
    const list = document.getElementById('commentList');
    list.innerHTML = comments.map(c => 
        <div class="comment-item">
            <strong>${escapeHtml(c.author)}</strong>
            <span style="font-size: 0.75rem; color: var(--text-secondary); margin-left: 8px;">${formatDate(c.createdAt)}</span>
            <p>${escapeHtml(c.content)}</p>
        </div>
    ).join('');
}

async function postComment() {
    if (!currentVideo) return;
    const author = document.getElementById('commentAuthor').value.trim() || 'AAHM Viewer';
    const content = document.getElementById('commentText').value.trim();
    if (!content) return;

    const res = await fetch(${API_BASE}/${currentVideo.id}/comments, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author, content })
    });
    currentVideo = await res.json();
    document.getElementById('commentText').value = '';
    updateWatchUI(currentVideo);
}

async function likeCurrentVideo() {
    if (!currentVideo) return;
    const res = await fetch(${API_BASE}/${currentVideo.id}/like, { method: 'POST' });
    currentVideo = await res.json();
    updateWatchUI(currentVideo);
}

async function dislikeCurrentVideo() {
    if (!currentVideo) return;
    const res = await fetch(${API_BASE}/${currentVideo.id}/dislike, { method: 'POST' });
    currentVideo = await res.json();
    updateWatchUI(currentVideo);
}

async function toggleSubscribe() {
    if (!currentVideo) return;
    const res = await fetch(${API_BASE}/${currentVideo.id}/subscribe, { method: 'POST' });
    currentVideo = await res.json();
    updateWatchUI(currentVideo);
}

async function toggleWatchLater() {
    if (!currentVideo) return;
    const res = await fetch(${API_BASE}/${currentVideo.id}/watch-later, { method: 'POST' });
    currentVideo = await res.json();
    updateWatchUI(currentVideo);
}

async function deleteCurrentVideo() {
    if (!currentVideo || !confirm('Delete this video permanently?')) return;
    await fetch(${API_BASE}/${currentVideo.id}, { method: 'DELETE' });
    resetHome();
}

function resetHome() {
    const player = document.getElementById('mainPlayer');
    player.pause();
    player.src = '';
    document.getElementById('watchView').classList.add('hidden');
    document.getElementById('homeView').classList.remove('hidden');
    document.getElementById('categoryBar').classList.remove('hidden');
    loadVideos();
}

function selectNav(el, filter) {
    document.querySelectorAll('.side-item').forEach(i => i.classList.remove('active'));
    el.classList.add('active');
    resetHome();
    if (filter === 'all') loadVideos();
    else loadVideos(?filter=${filter});
}

function filterByCategory(category, pillEl = null) {
    if (pillEl) {
        document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
        pillEl.classList.add('active');
    }
    resetHome();
    loadVideos(?category=${encodeURIComponent(category)});
}

function handleSearchKey(e) {
    if (e.key === 'Enter') executeSearch();
}

function executeSearch() {
    const q = document.getElementById('searchInput').value.trim();
    resetHome();
    loadVideos(?search=${encodeURIComponent(q)});
}
function openUploadModal() {
    document.getElementById('uploadModal').classList.remove('hidden');
}

function closeUploadModal() {
    document.getElementById('uploadModal').classList.add('hidden');
    document.getElementById('uploadStatus').textContent = '';
}

async function submitVideoUpload(e) {
    e.preventDefault();
    const btn = document.getElementById('uploadSubmitBtn');
    const status = document.getElementById('uploadStatus');

    const formData = new FormData();
    formData.append('title', document.getElementById('vidTitle').value);
    formData.append('channelName', document.getElementById('vidChannel').value);
    formData.append('category', document.getElementById('vidCategory').value);
    formData.append('description', document.getElementById('vidDesc').value);
    formData.append('file', document.getElementById('vidFile').files[0]);

    btn.disabled = true;
    status.textContent = 'Uploading video to server... Please wait.';

    try {
        const res = await fetch(${API_BASE}/upload, {
            method: 'POST',
            body: formData
        });
        if (res.ok) {
            document.getElementById('uploadForm').reset();
            closeUploadModal();
            resetHome();
        } else {
            status.textContent = 'Upload failed. Check file size or server logs.';
        }
    } catch (err) {
        status.textContent = 'Network error during upload.';
    } finally {
        btn.disabled = false;
    }
}

function toggleTheme() {
    const html = document.documentElement;
    const current = html.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    document.getElementById('themeToggle').textContent = next === 'dark' ? '☀️' : '🌙';
}

function formatDate(isoStr) {
    if (!isoStr) return 'Just now';
    return new Date(isoStr).toLocaleDateString();
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
}