#!/usr/bin/env python3
"""
Novotel Warszawa Centrum — Luxury 16:9 Room Tour Video Generator

Generates 8-second 720p 16:9 cinematic room walkthrough MP4s from real hotel
keyframe photography using the official Gemini Omni 1.2 Flash
(`gemini-omni-1.2-flash`) Interactions API + Files API workflow
(`google-genai >= 2.30.1`).

Usage:
    pip install "google-genai>=2.30.1"
    # Set GEMINI_API_KEY in environment or root .env
    python scripts/generate_room_videos.py
    python scripts/generate_room_videos.py --room superior
"""

from __future__ import annotations

import argparse
import base64
import os
import re
import sys
import time
import urllib.parse
from dataclasses import dataclass
from pathlib import Path
from typing import Any

MODEL_ID = "gemini-omni-1.2-flash"
API_VERSION = "v1beta"
REPO_ROOT = Path(__file__).resolve().parent.parent
OUTPUT_DIR = REPO_ROOT / "public" / "assets" / "videos"
FILE_POLL_INTERVAL_SECONDS = 2.0
FILE_POLL_TIMEOUT_SECONDS = 120.0
REQUEST_TIMEOUT_MS = 600 * 1000


def normalize_file_uri(uri: str) -> str:
    """Normalizes a Gemini Files API URI and strips any query parameters."""
    match = re.search(r"files/([a-zA-Z0-9_-]+)", uri)
    if match:
        return f"https://generativelanguage.googleapis.com/files/{match.group(1)}"
    parsed = urllib.parse.urlparse(uri)
    return urllib.parse.urlunparse(parsed._replace(query=""))


def redact_secret(text: str, secret: str | None) -> str:
    """Redacts API keys or sensitive query tokens from diagnostic output."""
    redacted = text
    if secret and len(secret) >= 8:
        redacted = redacted.replace(secret, "[REDACTED_KEY]")
    redacted = re.sub(r"AIza[0-9A-Za-z_\-]{20,}", "[REDACTED_KEY]", redacted)
    redacted = re.sub(r"AQ\.[0-9A-Za-z_\-]{16,}", "[REDACTED_KEY]", redacted)
    redacted = re.sub(
        r"([?&](?:key|api_key|apiKey|access_token|auth|signature)=)[^&\s\"'<>()]+",
        r"\1[REDACTED]",
        redacted,
    )
    return redacted


@dataclass(frozen=True)
class RoomVideoJob:
    room_id: str
    output_filename: str
    first_frame: Path
    last_frame: Path
    prompt: str


ROOM_VIDEO_JOBS: tuple[RoomVideoJob, ...] = (
    RoomVideoJob(
        room_id="superior",
        output_filename="superior-tour.mp4",
        first_frame=REPO_ROOT
        / "public"
        / "assets"
        / "rooms"
        / "superior"
        / "superior-main.jpg",
        last_frame=REPO_ROOT
        / "public"
        / "assets"
        / "rooms"
        / "superior"
        / "superior-teal-wall.jpg",
        prompt=(
            "Smooth luxury hotel gimbal glide starting wide on the king bed "
            "and twin burnt-orange armchairs, slowly arcing right across the "
            "crisp white linens toward the deep teal accent wall and warm "
            "glowing globe pendant light. Architectural cinematography, 24fps, "
            "soft Warsaw dusk light through sheer curtains, subtle quiet room "
            "ambiance, no speech, no music, no warping."
        ),
    ),
    RoomVideoJob(
        room_id="standard",
        output_filename="standard-tour.mp4",
        first_frame=REPO_ROOT
        / "public"
        / "assets"
        / "rooms"
        / "standard"
        / "standard-main.jpg",
        last_frame=REPO_ROOT
        / "public"
        / "assets"
        / "rooms"
        / "standard"
        / "standard-desk-oak.jpg",
        prompt=(
            "Silky slow-motion Steadicam pan from the modern white bed and "
            "grey sculptural lounge chair smoothly sweeping right to reveal "
            "the light-oak TV paneling, ergonomic desk lamp, and minibar "
            "cabinet. Natural afternoon daylight through sheer curtains, "
            "crisp architectural lines, 24fps, quiet ambiance, no distortion."
        ),
    ),
)


def _read_key_from_dotenv(env_path: Path, key_name: str) -> str | None:
    """Lightweight .env parser; never prints or logs secret values."""
    if not env_path.is_file():
        return None

    try:
        raw_lines = env_path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return None

    for raw_line in raw_lines:
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[len("export ") :].strip()
        if "=" not in line:
            continue
        name, value = line.split("=", 1)
        if name.strip() != key_name:
            continue
        cleaned = value.strip()
        if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in ("'", '"'):
            cleaned = cleaned[1:-1].strip()
        if cleaned:
            return cleaned
    return None


def resolve_gemini_api_key() -> str | None:
    """Reads GEMINI_API_KEY from os.environ, falling back to root .env."""
    env_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if env_key:
        return env_key

    for candidate in (REPO_ROOT / ".env", REPO_ROOT / ".vscode" / ".env"):
        found = _read_key_from_dotenv(candidate, "GEMINI_API_KEY")
        if found:
            return found

    return None


def upload_and_wait_active(client: Any, file_path: Path) -> Any:
    """Uploads a JPEG keyframe via the Gemini Files API and polls until ACTIVE."""
    uploaded = client.files.upload(file=str(file_path))
    deadline = time.monotonic() + FILE_POLL_TIMEOUT_SECONDS

    while True:
        state_obj = getattr(uploaded, "state", None)
        state_name = (
            getattr(state_obj, "name", None)
            or (str(state_obj) if state_obj is not None else "")
        ).upper()

        if state_name.endswith("ACTIVE"):
            return uploaded
        if state_name.endswith("FAILED"):
            raise RuntimeError(
                f"Gemini Files API processing failed for {file_path.name}."
            )
        if time.monotonic() >= deadline:
            raise TimeoutError(
                f"Timed out waiting for {file_path.name} to become ACTIVE."
            )

        time.sleep(FILE_POLL_INTERVAL_SECONDS)
        uploaded = client.files.get(name=uploaded.name)


def extract_output_video(interaction: Any) -> tuple[str | None, str | bytes | None]:
    """Extracts (uri, inline_data) from an Interactions API video response."""
    output_video = getattr(interaction, "output_video", None)
    if output_video is not None:
        uri = getattr(output_video, "uri", None)
        data = getattr(output_video, "data", None)
        if uri or data:
            return uri, data

    outputs = getattr(interaction, "outputs", None) or []
    for item in outputs:
        item_type = getattr(item, "type", None) or (
            item.get("type") if isinstance(item, dict) else None
        )
        if item_type == "video":
            uri = getattr(item, "uri", None) or (
                item.get("uri") if isinstance(item, dict) else None
            )
            data = getattr(item, "data", None) or (
                item.get("data") if isinstance(item, dict) else None
            )
            if uri or data:
                return uri, data

    return None, None


def save_video_output(
    client: Any,
    interaction: Any,
    destination: Path,
) -> None:
    """Downloads MP4 bytes via Files API URI, falling back to inline base64 data."""
    video_uri, video_data = extract_output_video(interaction)
    destination.parent.mkdir(parents=True, exist_ok=True)

    if video_uri:
        raw_bytes = client.files.download(file=video_uri)
        if isinstance(raw_bytes, (bytes, bytearray)):
            destination.write_bytes(bytes(raw_bytes))
            return
        if hasattr(raw_bytes, "read"):
            destination.write_bytes(raw_bytes.read())
            return

    if video_data is not None:
        if isinstance(video_data, (bytes, bytearray)):
            destination.write_bytes(bytes(video_data))
            return
        if isinstance(video_data, str):
            destination.write_bytes(base64.b64decode(video_data))
            return

    raise RuntimeError(
        "Interaction completed without a downloadable output_video URI or inline data."
    )


def generate_room_video(client: Any, job: RoomVideoJob) -> Path:
    """Uploads start/end keyframes and invokes gemini-omni-1.2-flash Interactions API."""
    output_path = OUTPUT_DIR / job.output_filename
    uploaded_files: list[Any] = []

    try:
        print(f"[{job.room_id}] Uploading start keyframe: {job.first_frame.name}")
        first_file = upload_and_wait_active(client, job.first_frame)
        uploaded_files.append(first_file)

        print(f"[{job.room_id}] Uploading final keyframe: {job.last_frame.name}")
        last_file = upload_and_wait_active(client, job.last_frame)
        uploaded_files.append(last_file)

        frame_binding_prompt = (
            "Use the first image as the starting frame and the second image "
            f"as the final frame. {job.prompt}"
        )

        print(
            f"[{job.room_id}] Generating 8s 720p 16:9 tour via {MODEL_ID} -> "
            f"{output_path.relative_to(REPO_ROOT)}"
        )
        interaction = client.interactions.create(
            model=MODEL_ID,
            input=[
                {
                    "type": "image",
                    "uri": normalize_file_uri(first_file.uri),
                    "mime_type": "image/jpeg",
                },
                {
                    "type": "image",
                    "uri": normalize_file_uri(last_file.uri),
                    "mime_type": "image/jpeg",
                },
                {
                    "type": "text",
                    "text": frame_binding_prompt,
                },
            ],
            response_format={
                "type": "video",
                "delivery": "uri",
                "aspect_ratio": "16:9",
                "resolution": "720p",
                "duration": "8s",
            },
        )

        save_video_output(client, interaction, output_path)
        size_kb = output_path.stat().st_size / 1024.0
        print(
            f"[{job.room_id}] Saved {output_path.relative_to(REPO_ROOT)} "
            f"({size_kb:.1f} KB)"
        )
        return output_path
    finally:
        for uploaded in uploaded_files:
            name = getattr(uploaded, "name", None)
            if not name:
                continue
            try:
                client.files.delete(name=name)
            except Exception:
                pass


def validate_prerequisites(
    jobs: list[RoomVideoJob],
    api_key: str | None,
) -> list[str]:
    """Validates API credentials and local keyframe presence before any network call."""
    issues: list[str] = []

    if not api_key:
        issues.append(
            "Missing GEMINI_API_KEY. Set GEMINI_API_KEY in your environment "
            "or add `GEMINI_API_KEY=<your-key>` to the repository root `.env` file."
        )

    for job in jobs:
        for label, path in (
            ("start frame", job.first_frame),
            ("final frame", job.last_frame),
        ):
            if not path.is_file():
                rel = path.relative_to(REPO_ROOT)
                issues.append(
                    f"Missing {job.room_id} {label}: `{rel}`. "
                    "Place the real hotel JPEG keyframe at this path before running."
                )

    return issues


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Generate 16:9 Novotel Warszawa Centrum room walkthrough MP4s "
            f"using {MODEL_ID} (google-genai >= 2.30.1)."
        )
    )
    parser.add_argument(
        "--room",
        choices=("all", "superior", "standard"),
        default="all",
        help="Which room tour video(s) to generate (default: all).",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    selected_jobs = [
        job
        for job in ROOM_VIDEO_JOBS
        if args.room == "all" or job.room_id == args.room
    ]

    api_key = resolve_gemini_api_key()
    issues = validate_prerequisites(selected_jobs, api_key)
    if issues:
        print(
            "Cannot generate room tour videos yet — prerequisites missing:",
            file=sys.stderr,
        )
        for idx, issue in enumerate(issues, start=1):
            print(f"  {idx}. {issue}", file=sys.stderr)
        print(
            "\nOnce prerequisites are in place, install `google-genai >= 2.30.1` "
            "and re-run:\n  python scripts/generate_room_videos.py",
            file=sys.stderr,
        )
        return 1

    try:
        from google import genai  # type: ignore[import-not-found]
        from google.genai import types  # type: ignore[import-not-found]
    except ImportError:
        print(
            "Missing required dependency `google-genai >= 2.30.1`.\n"
            "Install it with:\n  pip install \"google-genai>=2.30.1\"",
            file=sys.stderr,
        )
        return 1

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(
            api_version=API_VERSION,
            timeout=REQUEST_TIMEOUT_MS,
        ),
    )

    try:
        for job in selected_jobs:
            generate_room_video(client, job)
    except Exception as exc:
        print(
            f"Room tour video generation failed: {redact_secret(str(exc), api_key)}",
            file=sys.stderr,
        )
        return 1

    print("All requested Novotel room tour videos generated successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
