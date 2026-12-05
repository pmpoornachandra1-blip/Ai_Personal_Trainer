// static/js/script.js

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('exercise-form');
    const exerciseSelect = document.getElementById('exercise');
    const videoFeed = document.getElementById('video-feed');
    const videoUpload = document.getElementById('video-upload');
    const useWebcamBtn = document.getElementById('use-webcam-btn');
    const statusMsg = document.getElementById('status-msg');

    let currentVideo = '';

    function updateFeed() {
        const exercise = exerciseSelect.value;
        const params = new URLSearchParams({ exercise });
        if (currentVideo) {
            params.set('video', currentVideo);
        }
        params.set('_t', Date.now());
        videoFeed.src = '/video_feed?' + params.toString();
    }

    form.addEventListener('submit', function(e) {
        e.preventDefault();
        updateFeed();
    });

    videoUpload.addEventListener('change', async function() {
        const file = videoUpload.files[0];
        if (!file) return;

        statusMsg.textContent = 'Uploading video...';
        const formData = new FormData();
        formData.append('video', file);

        try {
            const resp = await fetch('/upload', { method: 'POST', body: formData });
            const data = await resp.json();
            if (!resp.ok) {
                statusMsg.textContent = 'Upload failed: ' + (data.error || resp.statusText);
                return;
            }
            currentVideo = data.filename;
            statusMsg.textContent = 'Playing uploaded video: ' + currentVideo;
            updateFeed();
        } catch (err) {
            statusMsg.textContent = 'Upload error: ' + err.message;
        }
    });

    useWebcamBtn.addEventListener('click', function() {
        currentVideo = '';
        videoUpload.value = '';
        statusMsg.textContent = 'Switched to webcam feed.';
        updateFeed();
    });
});
