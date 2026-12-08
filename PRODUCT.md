# xp3d-ctfd

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Solo players and competing teams at CTFs. They join before the event, solve under time pressure on laptops and desktops, and check standings, announcements or account status on phones.

## Product Purpose

`xp3d-ctfd` brings every player-facing CTFd 3.8 page into the desktop of a retro PC workstation. Players can explore the desk in 3D, then move to a full-size Screen Focus view for flag entry, long challenge descriptions or standings. CTFd remains the source of event content, permissions, scores and account state.

## Positioning and Brand Commitments

An event-configurable workstation with original Luna-era blue and silver chrome, a two-column Start menu, taskbar, system tray and original wallpaper, icons and cues. A seamless light-gray studio frames the complete isometric desk, beige CRT and PC, chair, and potted plant. CTFd controls the event name, any uploaded logo, the favicon, the schedule and CMS content. Use the built-in workstation emblem when no custom bezel image is configured.

## Operating Context

- **Overview.** The elevated orthographic camera frames the entire workstation with damped pointer parallax, a gentle idle sway, and CRT hover feedback. The top-left HUD shows the event identity, host label, UTC clock, sound and camera controls. The CRT retains its green power LED, Degauss control and camera switch.
- **Screen Focus.** The live desktop fills the viewport at native CSS layout scale. Enter from the desk, the CRT, or the camera controls. Return via the tray camera or Escape when no dialog or menu is handling the key. Remember the view preference locally. The organizer can set the initial view. Overview is the default on suitable large viewports, with Focus on compact or WebGL-unavailable devices. Keep touch scrolling, keyboard entry and browser zoom usable in both.
- **Desktop.** Shortcuts open Briefing.txt, Challenges, Scoreboard, Teams, Users and My Profile where permitted. The Start menu shows All Challenges and permitted categories with solved/total counts. A category switches the current Explorer filter or opens Challenges with that filter. Its account column links to standings, teams, users, notifications, profile, settings, the role-gated Admin Panel, and Log On/Log Off.
- **Windows and tray.** Taskbar buttons focus, minimize and restore the route window and floating dialogs. Desktop windows support titlebar drag on suitable viewports. The tray shows `HH:mm UTC`, CTF state/countdown, unread feedback, scanline and sound controls, and the view switch. Use reduced-motion alternatives. Synthesized sounds default on after the first interaction unless the organizer sets a muted default, with a shared mute preference and a quieter ambient hum in Screen Focus.

## Player Windows

| Surface | Window and behavior |
| --- | --- |
| Landing and CMS | Briefing.txt with event name, UTC start/end, live countdown, CTA for pre-start/live/ended, and editable `{{ content \| safe }}`. Fetch a standings excerpt once when score visibility is public and account visibility permits. |
| Challenges | Explorer window with category filters, search, Hide Solved and a file list with readable solved states. A linked challenge opens a dialog with description, files, hints, plugin controls and flag entry. |
| Scoreboard | Task Manager-inspired Standings and Performance Graph tabs. Highlight the top three and the current eligible user/team. Keep ECharts and CTFd polling and brackets. |
| Teams and users | Directory and property windows for list, public and private views, including existing team enrollment flows. |
| Log On and Welcome | Login, registration, reset request, new-password and confirmation flows, with the existing auth markup and validations. |
| Profile, settings and notifications | Account properties, preferences and notification history with existing read state. |
| Other player pages | Shared workstation chrome and an appropriate window for content and errors. Installation and admin pages are outside the player rollout. |

## Challenge Feedback

- **Incorrect.** Show a Flag Verification Error dialog with a red X, an optional brief shake and a synthesized cue while sound is enabled. Retry returns focus to the flag input. Enter and Escape dismiss the dialog without resubmitting.
- **Correct.** Show an acceptance dialog and a dismissible tray balloon that closes after five seconds. Refresh solved badges and category counts. Show the points and First Blood treatment when authoritative data confirms them.
- **Already solved, paused or rate limited.** Show a warning with the applicable CTFd status or message. Preserve auth redirects and existing error recovery.
- **Containers.** When the plugin supplies instance status, show pending feedback for start/stop and a tray balloon when the endpoint is ready. Keep the plugin's controls and request lifecycle intact.

## Product Principles

1. Keep timed play readable and efficient in both camera modes, including on compact screens and with reduced motion.
2. Keep CTFd's rendering, plugin, auth, visibility, localization and User/Team contracts intact. [Engineering contracts](AGENTS.md)
3. Keep scene rendering optional and scoreboard polling lightweight. Use original, compact theme assets and leave event facts and copy under organizer control.

## Milestones

1. **Shell and design system.** Build the workstation, camera modes, chrome, taskbar, live Start categories, dialog and balloon components, and tray controls. Verify projection and click targets, keyboard and touch, persistence, reduced motion, visibility and WebGL fallback.
2. **Landing and auth.** Migrate Briefing.txt and Log On/Welcome windows. Verify event states, fetch counts and permissions, CMS pages, and login, registration and both reset forms with Turnstile.
3. **Challenges.** Migrate Explorer and challenge dialogs. Verify standard, dynamic and Containers flows, deep links and category navigation, lifecycle hook ordering and API parity, submission feedback and instance transitions.
4. **Remaining pages and cleanup.** Migrate scoreboard, users, teams, settings and notifications and review all player-facing routes. Verify both modes, scoreboard polling and chart resizing, auth and role gates, localization, compact layouts and visual consistency. Remove FontAwesome after its remaining uses are migrated.
