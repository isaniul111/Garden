-- Reference PostgreSQL schema migration for Eternal Bloom – A Garden of Memories

CREATE TABLE IF NOT EXISTS albums (
  id TEXT PRIMARY KEY,
  title VARCHAR(100) NOT NULL,
  description VARCHAR(500) DEFAULT '',
  flower_id TEXT,
  cover_image TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS flowers (
  id TEXT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  flower_type VARCHAR(40) NOT NULL CHECK (
    flower_type IN (
      'sunflower', 'red_rose', 'pink_rose', 'tulip', 'daisy',
      'lavender', 'cherry_blossom', 'hibiscus', 'marigold', 'white_lily'
    )
  ),
  position_x DOUBLE PRECISION NOT NULL,
  position_y DOUBLE PRECISION NOT NULL DEFAULT 0,
  position_z DOUBLE PRECISION NOT NULL,
  scale DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  album_id TEXT NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  description VARCHAR(400) DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  album_id TEXT NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  caption VARCHAR(160) NOT NULL,
  story VARCHAR(600) DEFAULT '',
  memory_date VARCHAR(40) DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  email VARCHAR(200) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'visitor' CHECK (role IN ('visitor', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_flowers_album_id ON flowers(album_id);
CREATE INDEX IF NOT EXISTS idx_photos_album_order ON photos(album_id, display_order);
