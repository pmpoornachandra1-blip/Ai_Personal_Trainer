from flask import Flask, render_template, request, Response, jsonify
import cv2
import numpy as np
import os
import time
from werkzeug.utils import secure_filename
import mediapipe as mp
from mediapipe.tasks import python as mp_tasks
from mediapipe.tasks.python import vision
from exercises.squat import detect_squat
from exercises.push_up import detect_push_up
from exercises.bench_press import detect_bench_press
from exercises.dips import detect_dips
from exercises.pull_up import detect_pull_up
from exercises.crunches import detect_crunches
from utils.angle_calculation import calculate_angle
from utils.visualization import draw_landmarks, draw_feedback, draw_angle

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, 'uploads')
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Initialize MediaPipe Pose Landmarker
MODEL_PATH = os.path.join(BASE_DIR, 'pose_landmarker_lite.task')
base_options = mp_tasks.BaseOptions(model_asset_path=MODEL_PATH)
options = vision.PoseLandmarkerOptions(
    base_options=base_options,
    running_mode=vision.RunningMode.IMAGE
)
pose = vision.PoseLandmarker.create_from_options(options)
mp_pose = vision

def detect_exercise(frame, exercise):
    image_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=image_rgb)
    results = pose.detect(mp_image)

    if results.pose_landmarks:
        landmarks = results.pose_landmarks[0]
        feedback, angle = None, None

        if exercise == 'squat':
            feedback, angle = detect_squat(landmarks, mp_pose)
        elif exercise == 'pushup':
            feedback, angle = detect_push_up(landmarks, mp_pose)
        elif exercise == 'benchpress':
            feedback, angle = detect_bench_press(landmarks, mp_pose)
        elif exercise == 'dips':
            feedback, angle = detect_dips(landmarks, mp_pose)
        elif exercise == 'pullup':
            feedback, angle = detect_pull_up(landmarks, mp_pose)
        elif exercise == 'crunches':
            feedback, angle = detect_crunches(landmarks, mp_pose)

        return feedback, angle, results

    return None, None, None

def _placeholder_frame(message):
    frame = np.zeros((480, 640, 3), dtype=np.uint8)
    cv2.putText(frame, message, (30, 230),
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2, cv2.LINE_AA)
    cv2.putText(frame, "Upload a workout video above to test.", (90, 270),
                cv2.FONT_HERSHEY_SIMPLEX, 0.65, (180, 220, 255), 2, cv2.LINE_AA)
    _, buffer = cv2.imencode('.jpg', frame)
    return (b'--frame\r\n'
            b'Content-Type: image/jpeg\r\n\r\n' + buffer.tobytes() + b'\r\n')

def generate_frames(exercise, video_filename=None):
    if video_filename:
        video_path = os.path.join(UPLOAD_DIR, os.path.basename(video_filename))
        cap = cv2.VideoCapture(video_path)
    else:
        cap = cv2.VideoCapture(0)

    if not cap.isOpened():
        cap.release()
        yield _placeholder_frame("No webcam detected (/dev/video0)")
        return

    try:
        while True:
            success, frame = cap.read()
            if not success:
                if video_filename:
                    # Loop uploaded video
                    cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                    continue
                break

            feedback, angle, results = detect_exercise(frame, exercise)
            frame = draw_landmarks(frame, results)
            if angle is not None:
                position = [0.5, 0.5]
                frame = draw_angle(frame, angle, position)
            frame = draw_feedback(frame, feedback)

            ret, buffer = cv2.imencode('.jpg', frame)
            if not ret:
                continue

            yield (b'--frame\r\n'
                   b'Content-Type: image/jpeg\r\n\r\n' + buffer.tobytes() + b'\r\n')

            if video_filename:
                time.sleep(0.03)
    finally:
        cap.release()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/upload', methods=['POST'])
def upload_video():
    if 'video' not in request.files:
        return jsonify({'error': 'No video file provided'}), 400
    file = request.files['video']
    if not file.filename:
        return jsonify({'error': 'Empty filename'}), 400
    filename = secure_filename(file.filename)
    file.save(os.path.join(UPLOAD_DIR, filename))
    return jsonify({'filename': filename})

@app.route('/video_feed')
def video_feed():
    exercise = request.args.get('exercise', 'squat')
    video = request.args.get('video', '') or None
    return Response(generate_frames(exercise, video),
                    mimetype='multipart/x-mixed-replace; boundary=frame')

if __name__ == '__main__':
    app.run(debug=True)
