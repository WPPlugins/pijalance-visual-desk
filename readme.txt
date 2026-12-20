=== PIJAlance Visual Desk ===
Contributors: pijalance
Tags: news, graphics, video, social media, editorial workflow
Requires at least: 6.2
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.4.7
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/old-licenses/gpl-2.0.html

Turn published WordPress stories into branded graphics, captioned videos, and outros from your WordPress dashboard.

== Description ==

PIJAlance Visual Desk gives editors a browser-based production workspace. Load a post from your site, apply your newsroom's colors, fonts, and logos, then export a graphic or captioned story video.

* Create PNG graphics and carousels for portrait, square, and landscape formats.
* Arrange images and clips, edit scene captions and credits, and choose an instrumental soundtrack or upload your own.
* Create custom outros for different formats and platforms.
* Save house style templates in your browser and export them as JSON.
* Administrators can enable automatic SVG covers for newly published posts. Editors can download a saved cover from the story picker.

== Installation ==

1. Install and activate PIJAlance Visual Desk from the WordPress Plugins screen.
2. Select Visual Desk in the WordPress admin sidebar or Open Visual Desk on the Dashboard. You need permission to upload files. The editor is only visible in the admin area.
3. Recent published posts appear automatically. Search for a story and choose Graphics or Video beside its headline. You can also start manually below the list.

== Screenshots ==

1. Choose a published WordPress story and prepare a video or graphic.
2. Create a branded closing card in the outro editor.

== Frequently Asked Questions ==

= How does Visual Desk brand my posts? =

Open Visual Desk and select Graphics or Video beside a published post. The editor uses the site logo, then the site icon or site name if needed. It looks for theme colours and can sample the logo when a brand colour is missing. The featured image comes first, followed by images from the article, up to eight in total. Some image hosts block imports. You can replace images in the editor.

Adjust House style or choose Restore site branding to start over. Edit the story text and images, then make the graphics or render the full video. The initial video preview is silent.

= Do I need a PIJAlance Visual Desk account? =

The WordPress editor uses your WordPress sign-in. The separate hosted web editor has its own account flow.

= Where are projects and exports stored? =

Templates are saved in the current browser. Download PNG and video exports to keep them. When automatic covers are enabled, the SVG is stored with its WordPress post.

= Which browsers can export video? =

Video export depends on the browser and its available codecs. For MP4 export, use a current desktop browser with WebCodecs and H.264 encoding support.

= Does the plugin send my story or media to an external service? =

Story selection and automatic covers use your WordPress site. Rendering and file selection happen in your browser. If a selected post embeds images from another host, the browser may request those images directly from their URLs. The plugin does not send the post text or your local uploads to PIJAlance Visual Desk. Links to support, feedback, and the separately hosted editor open the PIJAlance Visual Desk website when you choose them.

== Changelog ==

= 1.4.7 =
* Applies site branding, imports featured and inline photos, and builds editable graphics and video previews.

= 1.4.6 =
* Shows recent published posts first, with search, featured images and direct Graphics and Video actions.

= 1.4.5 =
* Adds a Visual Desk sidebar menu, Dashboard widget and Installed Plugins shortcut. Keeps the original Media link.

= 1.4.4 =
* Adds 32 public instrumental tracks and 15 transitions while keeping publisher-specific media in the hosted newsroom collections.

= 1.4.3 =
* The local editor offers general templates. Publisher-specific presets are available only to approved newsrooms in the hosted Studio.

= 1.4.2 =
* Prepared the WordPress.org directory package with reviewer documentation, license notices, and a reproducible third-party video library reference.

== Third-party software ==

This plugin includes Mediabunny 1.66.5, licensed under MPL-2.0. The plugin ships the unmodified mediabunny.min.mjs bundle from that version. See studio/mediabunny-LICENSE.txt for its license.

* Source and build instructions: https://github.com/Vanilagy/mediabunny/tree/v1.66.5
* Exact release package: https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.5.tgz
