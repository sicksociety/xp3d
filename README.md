# xp3d-ctfd

A retro 3D workstation theme for CTFd 3.8+. Players enter through a standalone welcome gate and use a Luna-inspired desktop to read the event briefing, solve challenges, and check standings. CTFd supplies the event content, accounts, and permissions.

![Isometric Overview of the 3D workstation with the performance graph open on the CRT](docs/screenshots/studio-overview.png)

## Features

- **Isometric 3D studio diorama.** Explore a procedural workstation with a beige CRT, desk, and peripherals.
- **Windows XP Luna–inspired UI.** Browse challenges in Explorer, open the Start menu for quick links, and view standings in a Task Manager–inspired window.
- **Standalone welcome gate.** Welcome players with your event name, description, and optional terminal copy.
- **Guided camera and free-cam orbit.** Switch between the guided Overview, free camera orbit, and full-size Screen Focus.
- **Synthesized office and CRT audio.** Ambient hum and interaction cues start after player interaction. Players can mute them from the HUD or taskbar.
- **Mobile and WebGL fallback.** Compact screens default to Screen Focus. The same desktop works when WebGL is unavailable, with reduced-motion support.

## Screenshots

Captured during the original event deployment. The screenshots show that event’s branding and content.

### Screen Focus, event briefing, and notifications

![Screen Focus desktop with shortcuts and taskbar](docs/screenshots/screen-focus.png)

![Briefing.txt with event status, schedule, and standings](docs/screenshots/briefing.png)

![Notification History window](docs/screenshots/notification-history.png)

### Standings and performance graph

![Task Manager scoreboard standings](docs/screenshots/standings.png)

![Team scores plotted over time in the Performance Graph tab](docs/screenshots/performance-graph.png)

### Challenge Explorer and flag feedback

![Challenge Explorer with an open challenge dialog](docs/screenshots/challenge-dialog.png)

![Flag Verification Error dialog](docs/screenshots/flag-verification-error.png)

![Flag Accepted dialog and challenge-solved notification](docs/screenshots/flag-accepted.png)

## 1-minute Docker Compose deployment

From the directory containing your existing CTFd Compose file, clone the theme:

```sh
git clone https://github.com/sicksociety/xp3d-ctfd.git
```

Add the bind mount to the `ctfd` service’s existing `volumes` list:

```yaml
services:
  ctfd:
    volumes:
      - ./xp3d-ctfd:/opt/CTFd/CTFd/themes/xp3d-ctfd:ro
```

Apply the Compose change:

```sh
docker compose up -d ctfd
```

In CTFd, open **Admin → Config → Theme**, select **xp3d-ctfd**, and click **Update**. The repository includes the production bundles in `static/assets/` and the Vite manifest in `static/manifest.json`. The CTFd server needs only the mounted checkout.

## Customization

Set the CTF name and description under **Admin → Config → General**. Upload the event logo and favicon under **Admin → Config → Logo**. Edit the landing page under **Admin → Pages** to add rules, announcements, or organizer briefing content.

Under **Admin → Config → Theme → Theme Settings**, click **Build** to edit the theme options. Click **Update** in the editor, then **Update** on the Theme form to save. You can also paste a JSON object into the Theme Settings field. See [CTFd’s theme settings documentation](https://docs.ctfd.io/docs/settings/theme-headers-footers/#theme-settings) and the [settings schema](theme.config.json).

| Option | Key | Default |
| --- | --- | --- |
| Organization / Host Label | `xp3d_host_label` | `CTF Operations` |
| Welcome Gate Subtitle | `xp3d_welcome_subtitle` | CTF description, with built-in copy when empty |
| Terminal Tagline | `xp3d_terminal_tagline` | `CTF Workstation` |
| Default Ambient Audio | `xp3d_ambient_audio` | `true` |
| Initial View | `xp3d_initial_view` | `overview` on large screens. Set `focus` to start in Screen Focus. |
| Custom Bezel Image | `xp3d_bezel_asset` | Built-in terminal emblem |
| Custom Desktop Wallpaper | `xp3d_wallpaper_asset` | Built-in landscape |

For custom images, put the files in the deployed theme’s `static/custom/` folder and enter paths such as `custom/bezel.png` or `custom/wallpaper.webp`. The bezel image occupies the emblem area beside the event name. The wallpaper covers the desktop in both views. If you rebuild the theme, keep these files in `assets/public/custom/` so Vite copies them to `static/custom/`.

Theme settings define defaults for new players. The workstation remembers each player’s view and sound choices in their browser.

### Rebuild from source

Edit `assets/` and `templates/` in a local development checkout. Build with Node.js and npm:

```sh
npm install && npm run build
```

Include the refreshed `static/` output when distributing changes. Organizers can save event branding and theme settings in CTFd directly.

## Credits and license

**xp3d-ctfd • Built by sicksociety**

3D Workstation & OS concept inspired by Henry Heffernan ([henryheffernan.com](https://henryheffernan.com/)).

The original xp3d-ctfd work is available under the [MIT License](LICENSE). This theme builds on CTFd’s core-beta theme, whose original terms and attribution are included in [LICENSE-APACHE](LICENSE-APACHE). The bundled fonts are distributed under their SIL Open Font Licenses for [Sora](assets/fonts/Sora-OFL.txt) and [IBM Plex Sans](assets/fonts/IBM-Plex-Sans-OFL.txt).
