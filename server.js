const express = require("express");
const fetch = require("node-fetch");
const path = require("path");

const app = express();
const PORT = 4000;

// ===== Spotify credentials =====
const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;
// ===============================

let accessToken = "";
let tokenExpires = 0;

// Get Spotify access token
async function getAccessToken() {
  const now = Date.now();
  if (accessToken && now < tokenExpires) return accessToken;

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization:
        "Basic " +
        Buffer.from(CLIENT_ID + ":" + CLIENT_SECRET).toString("base64"),
    },
    body: "grant_type=client_credentials",
  });

  const data = await res.json();
  accessToken = data.access_token;
  tokenExpires = now + data.expires_in * 1000;
  return accessToken;
}

// ======= SEARCH API ==========
app.get("/api/search", async (req, res) => {
  try {
    const { q, type } = req.query;
    if (!q || !type)
      return res.status(400).json({ error: "Missing query or type" });

    const token = await getAccessToken();
    const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(
      q
    )}&type=${type}&limit=10`;

    const r = await fetch(url, {
      headers: { Authorization: "Bearer " + token },
    });
    const data = await r.json();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch from Spotify" });
  }
});

// ======= TOP GLOBAL PLAYLIST ==========
app.get("/api/top-global", async (req, res) => {
  try {
    const token = await getAccessToken();

    // Spotify’s “Top 50 – Global” playlist
    const playlistId = "6UeSakyzhiEt4NB3UAd6NQ";
    const url = `https://api.spotify.com/v1/playlists/${playlistId}`;

    const r = await fetch(url, {
      headers: { Authorization: "Bearer " + token },
    });
    const data = await r.json();

    if (!data.tracks || !data.tracks.items)
      return res.status(500).json({ error: "Playlist not found" });

    const songs = data.tracks.items.slice(0, 50).map((item, i) => ({
      rank: i + 1,
      name: item.track.name,
      artists: item.track.artists.map((a) => a.name).join(", "),
      album: item.track.album.name,
      image: item.track.album.images[0]?.url,
      url: item.track.external_urls.spotify,
    }));

    res.json(songs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load Top Global playlist" });
  }
});

// Serve static frontend
app.use(express.static(path.join(__dirname, "public")));

app.listen(PORT, () =>
  console.log(`✅ Server running on http://localhost:${PORT}`)
);
