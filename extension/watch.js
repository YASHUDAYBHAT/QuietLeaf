(() => {
  // Only intervene at startup. Reloading an already playing video can lose
  // the viewer's position, playlist or live edge.
  document.addEventListener('quietleaf-enabled', () => {
    let current='', finished=false;
    function check(){
      if(location.pathname!=='/watch'){current='';return}
      const url=new URL(location.href);
      const id=url.searchParams.get('v');
      if(id!==current){current=id;finished=false}
      if(finished || !id || !/^[\w-]{11}$/.test(id))return;
      if(url.hash || ['t','start','end','list','time_continue','clip'].some(k=>url.searchParams.has(k))){
        finished=true;
        return;
      }
      const player=document.getElementById('movie_player');
      const video=player?.querySelector('video.html5-main-video');
      if(!video || typeof player.loadVideoById!=='function')return;
      if(!player.classList.contains('ad-showing')){
        if(video.readyState>=2 && video.currentTime>0 && player.getVideoData?.()?.video_id===id)finished=true;
        return;
      }
      if(video.paused || !Number.isFinite(video.duration) || video.duration<=0)return;
      if(player.matches('.ytp-live,.ytp-player-minimized,.ytp-remote') || player.getPlaylist?.()?.length)return;
      finished=true;
      player.loadVideoById(id);
    }
    setInterval(check,100);
  },{once:true});
})();
