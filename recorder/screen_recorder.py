from datetime import datetime
from pathlib import Path

try:
    import tkinter as tk
    from tkinter import messagebox
except ImportError as exc:
    raise SystemExit("Tkinter is required. On Debian/Ubuntu, install python3-tk.") from exc

import cv2
import mss
import numpy as np

FPS = 30


def output_path():
    video_dir = Path.home() / "Videos"
    video_dir.mkdir(parents=True, exist_ok=True)
    return video_dir / f"screen-recording-{datetime.now():%Y%m%d-%H%M%S}.mp4"


class RecorderApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Screen Recorder")
        self.recording = False
        self.writer = None
        self.sct = None
        self.monitor = None
        self.width = 0
        self.height = 0
        self.output = None

        self.start_button = tk.Button(root, text="Start recording", command=self.start_recording)
        self.stop_button = tk.Button(root, text="Stop and save MP4", command=self.stop_recording, state=tk.DISABLED)
        self.status = tk.Label(root, text="Records the entire screen. No audio.")
        self.start_button.pack(padx=12, pady=(12, 6))
        self.stop_button.pack(padx=12, pady=6)
        self.status.pack(padx=12, pady=(6, 12))
        self.root.protocol("WM_DELETE_WINDOW", self.on_close)

    def start_recording(self):
        if self.recording:
            return
        try:
            self.output = output_path()
            self.sct = mss.mss()
            self.monitor = self.sct.monitors[0]
            self.width = self.monitor["width"] - self.monitor["width"] % 2
            self.height = self.monitor["height"] - self.monitor["height"] % 2
            fourcc = cv2.VideoWriter_fourcc(*"mp4v")
            self.writer = cv2.VideoWriter(str(self.output), fourcc, FPS, (self.width, self.height))
            if not self.writer.isOpened():
                raise RuntimeError("Could not open the MP4 writer")
        except Exception as exc:
            self.cleanup()
            messagebox.showerror("Screen Recorder", f"Could not start recording: {exc}")
            return

        self.recording = True
        self.start_button.config(state=tk.DISABLED)
        self.stop_button.config(state=tk.NORMAL)
        self.status.config(text="Recording...")
        self.record_next_frame()

    def record_next_frame(self):
        if not self.recording:
            return
        try:
            frame = np.array(self.sct.grab(self.monitor))
            frame = cv2.cvtColor(frame, cv2.COLOR_BGRA2BGR)
            self.writer.write(frame[:self.height, :self.width])
        except Exception as exc:
            self.stop_recording()
            messagebox.showerror("Screen Recorder", f"Recording failed: {exc}")
            return
        self.root.after(1000 // FPS, self.record_next_frame)

    def stop_recording(self):
        if not self.recording and self.writer is None:
            return
        self.recording = False
        output = self.output
        self.cleanup()
        self.start_button.config(state=tk.NORMAL)
        self.stop_button.config(state=tk.DISABLED)
        self.status.config(text="Ready")
        if output and output.exists():
            messagebox.showinfo("Screen Recorder", f"Saved to {output}")

    def cleanup(self):
        if self.writer is not None:
            self.writer.release()
            self.writer = None
        if self.sct is not None:
            self.sct.close()
            self.sct = None

    def on_close(self):
        self.recording = False
        self.cleanup()
        self.root.destroy()


def main():
    root = tk.Tk()
    RecorderApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()
