// A song of mine, played by SoundCloud. Nothing is asked of SoundCloud until someone presses play.
export function songPlayer(id, title) {
  const frame = document.createElement('iframe');
  frame.className = 'song-player';
  frame.title = title;
  frame.height = 166;
  frame.allow = 'autoplay; encrypted-media';
  frame.src = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent('https://api.soundcloud.com/tracks/' + id) +
    '&color=%23d23c1f&auto_play=true&hide_related=true&show_comments=false&show_reposts=false&show_teaser=false&visual=false';
  return frame;
}
