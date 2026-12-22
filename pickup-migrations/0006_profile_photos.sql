-- Keep small JPEGs out of the basketball snapshot and its JSON exports.
CREATE TABLE profile_photos (
  photo TEXT PRIMARY KEY,
  body BLOB NOT NULL CHECK(length(body) BETWEEN 4 AND 128000)
);
CREATE INDEX photo_upload_expiry ON photo_uploads(expires);
