# Desktop Screen Recorder

A small Python app that records the entire screen and saves an MP4 when you click **Stop and save MP4**.

## Setup

Tkinter must be installed as a system package. On Debian/Ubuntu:

```sh
sudo apt install python3-tk
```

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r recorder/requirements.txt
```

On Windows, activate the environment with `.venv\Scripts\activate` instead.

## Run

```sh
python recorder/screen_recorder.py
```

Click **Start recording**, then **Stop and save MP4**. The recording is saved in your `Videos` folder with a timestamped filename.

Only screen video is recorded. Microphone and system audio are not included.
