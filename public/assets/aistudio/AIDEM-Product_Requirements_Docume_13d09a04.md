AIDEM — Product Requirements Document

**Version:** 1.0  
**Platform:** Windows Desktop  
**Product Type:** Local Media Player

## 1. Product Overview

Aidem adalah aplikasi desktop untuk memutar dan mengelola koleksi musik serta video lokal dengan pengalaman penggunaan modern, minimalis, dan intuitif.

Aidem menggabungkan kemampuan media player seperti VLC dengan pengalaman navigasi dan pengelolaan library yang lebih modern.

**Product Vision:**  
Your media, your space.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Desktop Framework | Electron |
| Frontend | React |
| Styling | Tailwind CSS |
| Playback Engine | mpv |
| Database | SQLite |
| Build & Packaging | Electron Builder |
| Language | JavaScript |

## 3. Design System

**Visual Direction**
- Modern minimalism.
- Glassmorphism dan frosted glass.
- Dark theme sebagai default.
- Light theme sebagai alternatif.
- Subtle animations dan transitions.
- Rounded corners yang konsisten.
- Clean typography dan visual hierarchy.

**Design Principles**
1. Functionality over decoration.
2. Controls should be easy to discover.
3. Glass effects must not compromise readability.
4. Consistent spacing and component behavior.
5. Responsive desktop layout.

## 4. Application Navigation

Sidebar memiliki dua kondisi:

- Expanded: ikon dan label.
- Collapsed: ikon saja.

Sidebar dapat dibuka dan ditutup melalui tombol toggle. Gunakan tooltip saat collapsed dan simpan preferensi pengguna.

Menu:
1. Home
2. Music
3. Videos
4. Playlists
5. Play Queue
6. Settings

Persistent mini-player berada di bagian bawah aplikasi.

## 5. Core Features

### 5.1 Home
- Recently played music.
- Recently played videos.
- Continue watching.
- Recently added media.
- Quick access ke playlist.

### 5.2 Music Library
Tabs:
- Songs
- Albums
- Artists

Features:
- Scan local music folders.
- Alphabetical sorting sebagai default.
- Sorting berdasarkan title, artist, album, dan date added.
- Search dan filtering.
- Shuffle and Play.
- Play individual songs.
- Metadata dan album artwork.
- Favorites.

### 5.3 Video Library
- Scan video folders.
- Tampilan berdasarkan folder.
- Video dari root video directory langsung muncul di halaman utama Videos.
- Thumbnail dan metadata.
- Sorting dan search.
- Continue watching.
- Playback history.

### 5.4 Playlists
- Create playlist.
- Rename playlist.
- Delete playlist.
- Add/remove media.
- Grid dan list view.
- Reorder playlist items.
- Play.
- Shuffle and Play.

Create playlist menggunakan modal overlay berisi nama playlist serta tombol Create dan Cancel.

Playlist baru dibuat dalam keadaan kosong. User dapat menambahkan media melalui file explorer atau library.

### 5.5 Play Queue
- Display current playback queue.
- Music dan video support.
- Add/remove items.
- Reorder items.
- Clear queue.
- Save queue as playlist.
- Add queue items to existing playlist.
- Play next dan play later.

### 5.6 Video Player
- Play/Pause.
- Previous/Next.
- Seek.
- Volume control.
- Shuffle.
- Repeat Off / All / Once.
- Picture in Picture.
- Fullscreen.
- Subtitle selection.
- Playback speed.
- Aspect ratio.
- Add to playlist.

Playback controls menggunakan auto-hide overlay. Controls muncul saat user berinteraksi dan menghilang ketika idle.

### 5.7 Music Player
- Play/Pause.
- Previous/Next.
- Seek.
- Volume.
- Shuffle.
- Repeat.
- Album artwork.
- Track information.
- Equalizer.
- Queue access.

### 5.8 Gesture Controls

Gesture pada area video:

| Interaction | Action |
|---|---|
| Horizontal pointer swipe | Seek timeline |
| Vertical pointer swipe | Adjust volume |
| Scroll on timeline | Seek |
| Single click | Play/Pause |
| Double click | Fullscreen |
| Pointer movement | Show controls |
| Pointer idle | Hide controls |

Gesture harus memiliki threshold dan mekanisme pencegahan konflik antara click, double-click, dan drag.

### 5.9 Equalizer
- 10-band equalizer.
- Presets: Flat, Rock, Pop, Jazz, Classical.
- Bass boost.
- Treble adjustment.
- Custom presets.
- Reset.

### 5.10 Settings

**Library**
- Music directory.
- Video directory.
- Refresh library.
- Scan settings.

**Appearance**
- Dark/Light theme.
- Language.
- Sidebar preferences.

**Playback**
- Auto resize ratio.
- Volume boost.
- Rewind duration.
- Fast-forward duration.
- Default playback speed.
- Subtitle preferences.

**Interaction**
- On-screen controls.
- Gesture preferences.
- Control auto-hide duration.

## 6. Data Management

SQLite digunakan untuk menyimpan:
- Media metadata.
- File locations.
- Playlist information.
- Playlist items.
- Playback history.
- Resume positions.
- User preferences.
- Favorites.

Media asli tetap berada di folder milik user. Aidem tidak memindahkan atau menduplikasi file secara otomatis.

## 7. Application Architecture

**Renderer Process**
- React UI.
- Navigation.
- Library views.
- Player controls.

**Electron Main Process**
- Window management.
- Native file dialogs.
- Application lifecycle.
- Database coordination.

**Playback Layer**
- mpv integration.
- Playback commands.
- Audio/video rendering.
- Subtitle handling.
- Audio filters.

**Database Layer**
- SQLite.
- Persistent library and user data.

Gunakan IPC untuk komunikasi antara renderer dan main process. Jangan memberikan akses Node.js secara langsung kepada renderer.

## 8. Development Roadmap

| Phase | Scope |
|---|---|
| 01 | Project setup and architecture |
| 02 | Design system and main layout |
| 03 | Sidebar and navigation |
| 04 | Local media library |
| 05 | Music playback |
| 06 | Video playback |
| 07 | Playlist and queue |
| 08 | Gesture controls |
| 09 | Equalizer and advanced playback |
| 10 | Settings and personalization |
| 11 | Testing and optimization |
| 12 | Windows executable and installer |

## 9. Non-Functional Requirements

- Offline-first operation.
- No mandatory user account.
- Support common audio and video formats through mpv.
- Handle missing or inaccessible media files gracefully.
- Avoid unnecessary memory consumption.
- Preserve user preferences between sessions.
- Responsive desktop layout.
- Safe file system access.
- No automatic modification of original media files.

## 10. MVP Definition

Versi pertama Aidem dianggap usable apabila user dapat:

1. Membuka aplikasi desktop.
2. Menentukan folder musik dan video.
3. Memindai media lokal.
4. Menjelajahi music dan video library.
5. Memutar musik dan video.
6. Mengelola playlist.
7. Mengelola playback queue.
8. Menggunakan sidebar expanded/collapsed.
9. Mengatur tema dan playback preferences.
10. Menjalankan aplikasi sebagai Windows executable.

**Development Principle:** Build incrementally. Complete and test each feature before moving to the next phase.