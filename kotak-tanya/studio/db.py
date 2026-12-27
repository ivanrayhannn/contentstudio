"""Basis data studio (SQLite + SQLAlchemy).

Satu berkas `data/studio.db` (lokasi: env KT_DATA, default studio/data/). Tabel:
  users, sessions, user_secrets      — akun, sesi login (cookie), kunci API per user (ElevenLabs)
  youtube_accounts                   — akun YouTube yang dihubungkan per user (token OAuth)
  projects                           — satu ide cerita = satu proyek = satu workspace berkas (data/ws/<pid>/)
  storylines, story_beats            — storyline berversi (hook / konflik / penutup)
  storyboards, scenes                — storyboard berversi: adegan + dialog per tokoh
  ai_jobs                            — antrean pekerjaan latar (storyline, storyboard, generate, render, mix, impor, publish)
  claude_runs                        — permintaan video ke routine Claude Code (token sekali pakai per job)
  videos, video_versions             — video per proyek (hasil generate / impor / unggah) beserta versi berkasnya
  publications                       — unggahan ke YouTube (status, jadwal, URL)
"""
import json, os, time, uuid
from contextlib import contextmanager
from pathlib import Path
from sqlalchemy import (Boolean, Column, Float, ForeignKey, Integer, String, Text, create_engine, event, inspect, text)
from sqlalchemy.orm import DeclarativeBase, Session, relationship, sessionmaker

STUDIO = Path(__file__).resolve().parent
DATA = Path(os.environ.get("KT_DATA") or STUDIO / "data").resolve()
DB_PATH = DATA / "studio.db"

def now(): return time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime()) + "Z"
def new_id(prefix=""): return f"{prefix}{uuid.uuid4().hex[:12]}"

class Base(DeclarativeBase):
    def to_dict(self, *, exclude=()):
        d = {}
        for c in self.__table__.columns:
            if c.name in exclude: continue
            v = getattr(self, c.name)
            if c.name.endswith("_json") and isinstance(v, str):
                try: v = json.loads(v)
                except Exception: pass
                d[c.name[:-5]] = v
            else:
                d[c.name] = v
        return d

class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, default=lambda: new_id("u_"))
    email = Column(String, unique=True, nullable=False, index=True)
    name = Column(String, nullable=False, default="")
    password_hash = Column(String, nullable=False)
    is_admin = Column(Boolean, nullable=False, default=False)
    is_active = Column(Boolean, nullable=False, default=True)   # nonaktif: tidak bisa masuk, sesi lama tidak berlaku
    created_at = Column(String, nullable=False, default=now)
    last_login_at = Column(String, default="")
    def public(self): return {"id": self.id, "email": self.email, "name": self.name, "is_admin": self.is_admin, "is_active": self.is_active, "created_at": self.created_at, "last_login_at": self.last_login_at or ""}

class AppSetting(Base):
    """Pengaturan aplikasi yang bisa diubah admin dari panel (mis. open_signup)."""
    __tablename__ = "app_settings"
    key = Column(String, primary_key=True)
    value = Column(String, nullable=False, default="")
    updated_at = Column(String, nullable=False, default=now)

class LoginSession(Base):
    __tablename__ = "sessions"
    id = Column(String, primary_key=True)                       # token acak (nilai cookie)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(String, nullable=False, default=now)
    expires_at = Column(Float, nullable=False)                  # epoch
    user_agent = Column(String, default="")
    user = relationship("User")

class UserSecret(Base):
    __tablename__ = "user_secrets"
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    name = Column(String, primary_key=True)                     # mis. ELEVENLABS_API_KEY
    value = Column(Text, nullable=False)                        # tidak pernah dikirim ke klien
    updated_at = Column(String, nullable=False, default=now)

class YoutubeAccount(Base):
    __tablename__ = "youtube_accounts"
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    channel_id = Column(String, default="")
    channel_title = Column(String, default="")
    refresh_token = Column(Text, nullable=False)
    access_token = Column(Text, default="")
    token_expiry = Column(Float, default=0)                     # epoch
    scopes = Column(String, default="")
    connected_at = Column(String, nullable=False, default=now)
    def public(self): return {"channel_id": self.channel_id, "channel_title": self.channel_title, "connected_at": self.connected_at}

PLATFORMS = ["youtube", "tiktok", "reels"]
TONES = ["Santai", "Hangat & nostalgia", "Haru", "Kocak", "Inspiratif", "Misteri", "Dokumenter"]
STAGES = ["ide", "storyline", "storyboard", "video", "edit", "publish"]  # urutan alur bisnis

class Project(Base):
    __tablename__ = "projects"
    id = Column(String, primary_key=True, default=lambda: new_id("p_"))
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String, nullable=False)
    idea = Column(Text, nullable=False, default="")
    platform = Column(String, nullable=False, default="youtube")
    target_duration = Column(Integer, nullable=False, default=30)
    tone = Column(String, nullable=False, default="Santai")
    stage = Column(String, nullable=False, default="ide")       # tahap terjauh yang sudah dicapai
    status = Column(String, nullable=False, default="draft")    # draft | in_progress | completed
    workspace = Column(String, nullable=False, default="")      # folder relatif terhadap DATA (ws/<pid>)
    settings_json = Column(Text, nullable=False, default="{}")  # pengaturan generate (gaya, pembawa cerita, dll.)
    created_at = Column(String, nullable=False, default=now)
    updated_at = Column(String, nullable=False, default=now)
    user = relationship("User")

class Storyline(Base):
    __tablename__ = "storylines"
    id = Column(String, primary_key=True, default=lambda: new_id("sl_"))
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    version = Column(Integer, nullable=False, default=1)
    title = Column(String, nullable=False, default="")
    summary = Column(Text, nullable=False, default="")
    engine = Column(String, nullable=False, default="template")  # template | claude | manual
    created_at = Column(String, nullable=False, default=now)
    beats = relationship("StoryBeat", order_by="StoryBeat.order_index", cascade="all, delete-orphan")

class StoryBeat(Base):
    __tablename__ = "story_beats"
    id = Column(String, primary_key=True, default=lambda: new_id("b_"))
    storyline_id = Column(String, ForeignKey("storylines.id", ondelete="CASCADE"), nullable=False, index=True)
    order_index = Column(Integer, nullable=False, default=0)
    label = Column(String, nullable=False, default="konflik")   # hook | konflik | penutup
    content = Column(Text, nullable=False, default="")
    duration_estimate = Column(Integer, nullable=False, default=5)

class Storyboard(Base):
    __tablename__ = "storyboards"
    id = Column(String, primary_key=True, default=lambda: new_id("sb_"))
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    storyline_id = Column(String, ForeignKey("storylines.id", ondelete="SET NULL"))
    version = Column(Integer, nullable=False, default=1)
    engine = Column(String, nullable=False, default="template")
    created_at = Column(String, nullable=False, default=now)
    scenes = relationship("Scene", order_by="Scene.order_index", cascade="all, delete-orphan")

CAST = ["bima", "luna", "pakblok", "kwek", "narator"]   # tokoh dunia KOTAK TANYA + narator
SHOTS = ["wide", "medium", "close"]
PLACES = ["meja", "warung", "halaman", "kotak"]         # titik di dunia (lib/world.js) tempat adegan berlangsung

class Scene(Base):
    __tablename__ = "scenes"
    id = Column(String, primary_key=True, default=lambda: new_id("sc_"))
    storyboard_id = Column(String, ForeignKey("storyboards.id", ondelete="CASCADE"), nullable=False, index=True)
    order_index = Column(Integer, nullable=False, default=0)
    beat_label = Column(String, nullable=False, default="konflik")
    title = Column(String, nullable=False, default="")
    visual = Column(Text, nullable=False, default="")           # apa yang terlihat (deskripsi untuk mesin adegan / AI)
    dialogue_json = Column(Text, nullable=False, default="[]")  # [{speaker, text}]
    on_screen_text = Column(String, nullable=False, default="")
    duration = Column(Float, nullable=False, default=5)
    shot = Column(String, nullable=False, default="medium")     # wide | medium | close
    place = Column(String, nullable=False, default="meja")
    mood = Column(String, nullable=False, default="senyum")     # ekspresi dominan: senyum | senang | kaget | serius
    status = Column(String, nullable=False, default="pending")  # pending | rendered | failed

JOB_TYPES = ["storyline", "storyboard", "generate", "claude", "render", "mix", "import", "upload", "publish"]
JOB_STATUSES = ["queued", "running", "paused", "done", "failed", "canceled"]
JOB_ACTIVE = ("queued", "running", "paused")

class AiJob(Base):
    __tablename__ = "ai_jobs"
    id = Column(String, primary_key=True, default=lambda: new_id("j_"))
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    job_type = Column(String, nullable=False)
    name = Column(String, nullable=False, default="")
    status = Column(String, nullable=False, default="queued")
    progress = Column(Integer, nullable=False, default=0)
    log = Column(Text, nullable=False, default="")
    error = Column(Text)
    result_json = Column(Text, nullable=False, default="{}")
    tokens_used = Column(Integer)
    started_at = Column(String)
    finished_at = Column(String)
    created_at = Column(String, nullable=False, default=now)

class ClaudeRun(Base):
    """Satu permintaan ke routine Claude Code. Job-nya dikerjakan sesi Claude di luar proses ini, jadi bertahan saat server dimulai ulang."""
    __tablename__ = "claude_runs"
    job_id = Column(String, ForeignKey("ai_jobs.id", ondelete="CASCADE"), primary_key=True)
    mode = Column(String, nullable=False)                       # ide | storyboard | tes
    token_hash = Column(String, nullable=False)                 # sha256 token sekali pakai yang dibawa sesi Claude
    touched_at = Column(Float, nullable=False, default=0)       # epoch kabar terakhir
    tts_used = Column(Integer, nullable=False, default=0)

class Video(Base):
    __tablename__ = "videos"
    id = Column(String, primary_key=True, default=lambda: new_id("v_"))
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    source = Column(String, nullable=False, default="generated")  # generated | claude | imported | upload
    ep = Column(String, nullable=False, default="")             # folder episode di workspace (epNN) bila bisa diedit di studio
    title = Column(String, nullable=False, default="")
    storyboard_id = Column(String, ForeignKey("storyboards.id", ondelete="SET NULL"))
    created_at = Column(String, nullable=False, default=now)
    versions = relationship("VideoVersion", order_by="VideoVersion.created_at", cascade="all, delete-orphan")

class VideoVersion(Base):
    __tablename__ = "video_versions"
    id = Column(String, primary_key=True, default=lambda: new_id("vv_"))
    video_id = Column(String, ForeignKey("videos.id", ondelete="CASCADE"), nullable=False, index=True)
    label = Column(String, nullable=False)                      # silent | clean | clean_mix | studio_mix | final | upload | import
    path = Column(String, nullable=False)                       # relatif terhadap DATA
    duration = Column(Float, nullable=False, default=0)
    size = Column(Integer, nullable=False, default=0)
    width = Column(Integer, default=0)
    height = Column(Integer, default=0)
    job_id = Column(String)
    created_at = Column(String, nullable=False, default=now)

class Publication(Base):
    __tablename__ = "publications"
    id = Column(String, primary_key=True, default=lambda: new_id("pub_"))
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    version_id = Column(String, ForeignKey("video_versions.id", ondelete="SET NULL"))
    platform = Column(String, nullable=False, default="youtube")
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False, default="")
    tags_json = Column(Text, nullable=False, default="[]")
    privacy = Column(String, nullable=False, default="private")  # public | unlisted | private
    publish_at = Column(String)                                 # ISO UTC; terjadwal → diunggah private lalu dijadwalkan YouTube
    status = Column(String, nullable=False, default="queued")   # queued | scheduled | uploading | done | failed
    remote_id = Column(String)                                  # id video YouTube
    url = Column(String)
    error = Column(Text)
    job_id = Column(String)
    created_at = Column(String, nullable=False, default=now)
    updated_at = Column(String, nullable=False, default=now)


_engine = None; _Session = None

def engine():
    global _engine, _Session
    if _engine is None:
        DATA.mkdir(parents=True, exist_ok=True)
        _engine = create_engine(f"sqlite:///{DB_PATH}", future=True, connect_args={"check_same_thread": False, "timeout": 30})
        @event.listens_for(_engine, "connect")
        def _pragma(conn, _):
            cur = conn.cursor(); cur.execute("PRAGMA foreign_keys=ON"); cur.execute("PRAGMA journal_mode=WAL"); cur.execute("PRAGMA busy_timeout=30000"); cur.close()
        _Session = sessionmaker(bind=_engine, expire_on_commit=False, future=True)
    return _engine

def init_db():
    """Buat tabel yang belum ada + tambah kolom baru pada tabel lama (migrasi ringan, aman dijalankan berulang)."""
    eng = engine(); Base.metadata.create_all(eng)
    insp = inspect(eng)
    with eng.begin() as conn:
        for table in Base.metadata.sorted_tables:
            have = {c["name"] for c in insp.get_columns(table.name)}
            for col in table.columns:
                if col.name in have: continue
                typ = col.type.compile(eng.dialect)
                default = ""
                if col.default is not None and not callable(col.default.arg):
                    v = col.default.arg; default = f" DEFAULT {v!r}" if isinstance(v, str) else f" DEFAULT {int(v) if isinstance(v, bool) else v}"
                conn.execute(text(f'ALTER TABLE {table.name} ADD COLUMN "{col.name}" {typ}{default}'))

@contextmanager
def session() -> Session:
    engine(); s = _Session()
    try:
        yield s; s.commit()
    except Exception:
        s.rollback(); raise
    finally:
        s.close()

def jdump(x): return json.dumps(x, ensure_ascii=False)
def jload(s, default=None):
    try: return json.loads(s) if s else (default if default is not None else {})
    except Exception: return default if default is not None else {}
