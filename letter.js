'use strict';
const get = selector => document.querySelector(selector);
const all = selector => document.querySelectorAll(selector);
const frame = get('#frame'), film = get('#film'), skip = get('#skip');
const replay = get('#replay'), unseal = get('#unseal'), root = document.documentElement;
const pageURL = get('meta[property="og:url"]').content;
const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
const ring = replay.querySelector('.elapsed');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let version = 0, timer, tick, touch = null, waiting = false;
function buttonLabel(label) {
  replay.title = replay.querySelector('span').textContent = label;
  const icon = {'暂停开场':'#pause','重播开场':'#turn'}[label] || '#play';
  replay.querySelector('use').setAttribute('href',icon);
}
function drawProgress() {
  const elapsed = film.currentTime;
  const progress = film.duration ? elapsed / film.duration : 0;
  ring.style.strokeDashoffset = String(100 - 100 * progress);
  frame.classList.toggle('light', elapsed < 3.05);
  if(!film.paused && !film.ended) tick = requestAnimationFrame(drawProgress);
}
function finish() {
  ++version;
  waiting = false;
  film.autoplay = false;
  cancelAnimationFrame(tick);
  touch = null;
  clearTimeout(timer);
  film.pause();
  root.classList.remove('first');
  frame.classList.remove('running','dragging','light');
  ring.style.strokeDashoffset = '100';
  skip.hidden = unseal.hidden = true;
  replay.hidden = false;
  buttonLabel('重播开场');
}
function playFilm(restart = true, auto = false) {
  clearTimeout(timer);
  const run = ++version;
  waiting = false;
  film.defaultMuted = film.muted = film.playsInline = true;
  film.autoplay = auto;
  cancelAnimationFrame(tick);
  if (restart && film.currentTime > 0) film.currentTime = 0;
  unseal.hidden = false;
  unseal.textContent = '';
  unseal.setAttribute('aria-label','打开请柬');
  skip.hidden = false;
  replay.hidden = true;
  if (restart) root.classList.add('first');
  if (auto) setTimeout(() => {
    if (version === run && !unseal.hidden) unseal.textContent = '轻触开信';
  },1800);
  timer = setTimeout(() => {
    if(run !== version) return;
    finish();
    buttonLabel('播放开场');
  }, 8500);
  film.play().then(() => {
    if (run !== version) return;
    clearTimeout(timer);
    unseal.hidden = true;
    frame.classList.add('running');
    buttonLabel('暂停开场');
    root.classList.remove('first');
    film.autoplay = false;
    replay.hidden = false;
    drawProgress();
    timer = setTimeout(finish,16000);
  }).catch(err => {
    if (run !== version) return;
    clearTimeout(timer);
    film.autoplay = false;
    if (auto && err.name === 'NotAllowedError') {
      unseal.textContent = '轻触开信';
      buttonLabel('播放开场');
      return;
    }
    finish();
    buttonLabel('播放开场');
  });
}
skip.onclick = finish;
unseal.onclick = () => playFilm();
film.onended = finish;
film.onerror = () => { finish(); buttonLabel('重试开场'); };
replay.onclick = () => {
  if(frame.classList.contains('running')) {
    if(film.paused) playFilm(false);
    else {
      ++version;
      clearTimeout(timer);
      film.pause();
      buttonLabel('继续播放');
    }
    return;
  }
  window.scrollTo({top:0,behavior:'instant'});
  if (film.error) film.load();
  playFilm();
};
function enter() {
  if (document.hidden) {waiting = true;return;}
  film.preload = 'auto';
  playFilm(true,true);
}
if (root.classList.contains('first')) enter();
else buttonLabel('播放开场');
// A restored history entry can reuse the page without executing the script again.
window.addEventListener('pageshow', e => {
  if(e.persisted && !reducedMotion.matches && !['#album','#letter','#paper'].includes(location.hash)
    && scrollY < 5 && !get('dialog[open]')) enter();
});
document.addEventListener('WeixinJSBridgeReady', () => {
  if(!unseal.hidden && film.paused && root.classList.contains('first') && !document.hidden) enter();
}, {once:true});
// On a cover drag, take over playback only after the gesture is horizontal.
frame.addEventListener('pointerdown', e => {
  if (e.target.closest('button') || !e.isPrimary || e.button !== 0 || !Number.isFinite(film.duration)) return;
  touch = {id:e.pointerId,x:e.clientX,y:e.clientY,active:false};
});
frame.addEventListener('pointermove', e => {
  if(!touch || touch.id !== e.pointerId) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  if(!touch.active){
    if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {touch = null; return;}
    if (Math.abs(dx) < 10) return;
    touch.active = true;
    touch.start = frame.classList.contains('running') ? film.currentTime : dx > 0 ? 0 : 4.4;
    ++version;
    clearTimeout(timer);
    film.pause();
    frame.setPointerCapture(e.pointerId);
    frame.classList.add('running','dragging');
    skip.hidden = true;
  }
  const t = Math.max(0,Math.min(4.45,touch.start + dx / frame.clientWidth * 6.1));
  film.currentTime = t;
  drawProgress();
  get('#progress').style.transform = 'scaleX('+(t/4.45)+')';
});
function release(e){
  if(!touch || touch.id !== e.pointerId) return;
  const moved = touch.active;
  touch = null;
  if(!moved) return;
  frame.classList.remove('dragging');
  playFilm(false);
}
for(const name of ['pointerup','pointercancel','lostpointercapture']) frame.addEventListener(name,release);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && waiting) enter();
  else if (document.hidden && !skip.hidden) finish();
});

function openSheet(dialog) {
  finish();
  const note = dialog.querySelector('.feedback');
  if(note) note.textContent = '';
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else {
    dialog.setAttribute('open','');
    document.body.classList.add('sheet-open');
    dialog.querySelector('.close').focus();
  }
  dialog.scrollTop = 0;
}
all('[data-open]').forEach(button => {
  button.onclick = () => openSheet(document.getElementById(button.dataset.open));
});
all('dialog').forEach(dialog => {
  if(typeof dialog.showModal !== 'function') {
    dialog.close = () => {
      dialog.removeAttribute('open');
      document.body.classList.remove('sheet-open');
    };
  }
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.addEventListener('click',e=>{
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
  });
});
all('a[href^="#"]').forEach(a => a.addEventListener('click',finish));

const captions = [
  '树荫下，张涛牵着可馨转了个圈','花束旁，两个人靠在一起',
  '白玫瑰旁，两个人轻轻闭上眼睛','白纱与黑西装，牵起的手',
  '并肩而坐，可馨举着捧花','礼堂里，我们牵着手回头',
  '花瓣飘落，礼堂里相视而笑','我们俩向你挥手'
];
const box = get('#lightbox'), photo = get('#large');
let index = 0, swipe = null;
function display(i) {
  index = (i + captions.length) % captions.length;
  photo.alt = captions[index];
  photo.src = 'images/photo-'+(index+1)+'.webp';
  get('#position').textContent = (index+1)+' / '+captions.length;
}
all('[data-photo]').forEach(button => {
  button.onclick = () => {display(Number(button.dataset.photo)); openSheet(box);};
});
get('#prev').onclick = () => display(index-1);
get('#nextPhoto').onclick = () => display(index+1);
box.onkeydown = e => {
  if(e.key === 'ArrowLeft') display(index-1);
  if(e.key === 'ArrowRight') display(index+1);
};
const stage = get('#picture');
stage.onpointerdown = e => {
  if(!e.isPrimary){swipe=null;return;}
  stage.setPointerCapture(e.pointerId);
  swipe={x:e.clientX,y:e.clientY,background:e.target===stage};
};
stage.onpointercancel = () => {swipe=null;};
stage.onpointerup = e => {
  if(!swipe) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if(Math.abs(dx)>36 && Math.abs(dx)>Math.abs(dy)) display(index+(dx<0?1:-1));
  else if(swipe.background && Math.abs(dx)+Math.abs(dy)<8) box.close();
  swipe = null;
};

async function copyText(str, feedback, done, fallback) {
  let ok = false;
  try {await navigator.clipboard.writeText(str); ok = true;}
  catch {
    const tmp = document.createElement('textarea');
    tmp.value = str;
    tmp.style.cssText = 'position:fixed;opacity:0;top:0;left:0;width:2px;height:2px';
    tmp.readOnly = true;
    feedback.parentElement.appendChild(tmp);
    tmp.select();
    tmp.setSelectionRange(0,str.length);
    try{ok = document.execCommand('copy');}catch{}
    tmp.remove();
  }
  feedback.textContent = ok ? done : fallback;
  return ok;
}
get('#copy-place').onclick = () => copyText(get('#venue strong').textContent,get('#venue .feedback'),'已复制酒店名称','请长按酒店名称进行复制');
if(inWeChat) {
  get('#venue .note').insertAdjacentHTML('afterend',
    '<p class="note calendar-help">若无法保存日历，请点右上角「···」<br>用手机浏览器打开请柬后再保存。</p>');
}
get('#calendar').onclick = () => {
  get('#venue .feedback').textContent = inWeChat ? '' : '若未打开日历，可在下载后打开日历文件。';
};
const shareSheet = get('#share-sheet');
function showCard() {
  const image = get('#invite-card');
  if (!image.hasAttribute('src')) {
    image.onerror = () => {
      image.hidden = true;
      get('#share-sheet .note').textContent = '图片暂时未载入，可以复制链接分享。';
    };
    image.src = 'images/invite-card.jpg';
  }
  openSheet(shareSheet);
}
get('#copy-link').onclick = () => copyText(pageURL,get('#share-sheet .feedback'),
  '请柬链接已复制。','长按复制 '+pageURL);
get('#share').onclick = async () => {
  const note = get('#shared');
  note.textContent = '';
  if(inWeChat) return showCard();
  if(navigator.share){
    try {await navigator.share({title:document.title,url:pageURL});return;}
    catch(err){if(err.name==='AbortError')return;}
  }
  if(!await copyText(pageURL,note,'已复制请柬链接，粘贴即可分享。','')) showCard();
};

const rsvp = get('#rsvp'), people = get('#people'), guest = get('#guest');
const message = get('#message'), statusLine = get('#reply .feedback');
const count = () => Math.max(1,Math.min(99,Math.trunc(Number(people.value))||1));
function compose(){
  const attendance = rsvp.elements.attend.value;
  get('#group').hidden = attendance !== 'yes';
  people.disabled = attendance !== 'yes';
  get('#less').disabled = count() <= 1;
  get('#more').disabled = count() >= 99;
  const who = guest.value.trim();
  const answer = {
    yes:count() === 1 ? '2 月 20 日我会来，婚礼见！' : '2 月 20 日我们一共 '+count()+' 人来，婚礼见！',
    later:'2 月 20 日的安排我稍后再确认，祝你们新婚快乐！',
    no:'很遗憾这次不能到场，祝你们新婚快乐，长长久久！'
  };
  message.value = '可馨、张涛，'+(who ? '我是'+who+'。' : '')+answer[attendance];
  statusLine.textContent = '';
}
function setCount(n) {people.value = n; compose();}
get('#less').onclick = () => setCount(count()-1);
get('#more').onclick = () => setCount(count()+1);
people.onchange = () => setCount(count());
rsvp.oninput = e => {
  statusLine.textContent = '';
  if(e.target !== message) compose();
};
rsvp.onsubmit = async e => {
  e.preventDefault();
  if(!message.value.trim()){statusLine.textContent='请先写下回信。';message.focus();return;}
  const success = await copyText(message.value.trim(),statusLine,'回信已复制，请回到微信粘贴并发送。','请长按上方回信，选择复制。');
  if(!success) {message.focus();message.select();}
};
compose();
