# ERD KOTAK TANYA Studio

Dibangkitkan dari model SQLAlchemy di `studio/db.py`. Gambar: `docs/erd.png`.

```mermaid
erDiagram
    app_settings {
        varchar key PK
        varchar value
        varchar updated_at
    }
    users {
        varchar id PK
        varchar email
        varchar name
        varchar password_hash
        boolean is_admin
        boolean is_active
        varchar created_at
        varchar last_login_at
    }
    projects {
        varchar id PK
        varchar user_id FK
        varchar title
        text idea
        varchar platform
        integer target_duration
        varchar tone
        varchar stage
        varchar status
        varchar workspace
        text settings_json
        varchar created_at
        varchar updated_at
    }
    sessions {
        varchar id PK
        varchar user_id FK
        varchar created_at
        float expires_at
        varchar user_agent
    }
    user_secrets {
        varchar user_id PK,FK
        varchar name PK
        text value
        varchar updated_at
    }
    youtube_accounts {
        varchar user_id PK,FK
        varchar channel_id
        varchar channel_title
        text refresh_token
        text access_token
        float token_expiry
        varchar scopes
        varchar connected_at
    }
    ai_jobs {
        varchar id PK
        varchar user_id FK
        varchar project_id FK
        varchar job_type
        varchar name
        varchar status
        integer progress
        text log
        text error
        text result_json
        integer tokens_used
        varchar started_at
        varchar finished_at
        varchar created_at
    }
    storylines {
        varchar id PK
        varchar project_id FK
        integer version
        varchar title
        text summary
        varchar engine
        varchar created_at
    }
    claude_runs {
        varchar job_id PK,FK
        varchar mode
        varchar token_hash
        float touched_at
        integer tts_used
    }
    story_beats {
        varchar id PK
        varchar storyline_id FK
        integer order_index
        varchar label
        text content
        integer duration_estimate
    }
    storyboards {
        varchar id PK
        varchar project_id FK
        varchar storyline_id FK
        integer version
        varchar engine
        varchar created_at
    }
    scenes {
        varchar id PK
        varchar storyboard_id FK
        integer order_index
        varchar beat_label
        varchar title
        text visual
        text dialogue_json
        varchar on_screen_text
        float duration
        varchar shot
        varchar place
        varchar mood
        varchar status
    }
    videos {
        varchar id PK
        varchar project_id FK
        varchar source
        varchar ep
        varchar title
        varchar storyboard_id FK
        varchar created_at
    }
    video_versions {
        varchar id PK
        varchar video_id FK
        varchar label
        varchar path
        float duration
        integer size
        integer width
        integer height
        varchar job_id
        varchar created_at
    }
    publications {
        varchar id PK
        varchar project_id FK
        varchar user_id FK
        varchar version_id FK
        varchar platform
        varchar title
        text description
        text tags_json
        varchar privacy
        varchar publish_at
        varchar status
        varchar remote_id
        varchar url
        text error
        varchar job_id
        varchar created_at
        varchar updated_at
    }
    users ||--o{ projects : user_id
    users ||--o{ sessions : user_id
    users ||--o{ user_secrets : user_id
    users ||--o{ youtube_accounts : user_id
    users ||--o{ ai_jobs : user_id
    projects ||--o{ ai_jobs : project_id
    projects ||--o{ storylines : project_id
    ai_jobs ||--o{ claude_runs : job_id
    storylines ||--o{ story_beats : storyline_id
    projects ||--o{ storyboards : project_id
    storylines ||--o{ storyboards : storyline_id
    storyboards ||--o{ scenes : storyboard_id
    projects ||--o{ videos : project_id
    storyboards ||--o{ videos : storyboard_id
    videos ||--o{ video_versions : video_id
    projects ||--o{ publications : project_id
    users ||--o{ publications : user_id
    video_versions ||--o{ publications : version_id
```
