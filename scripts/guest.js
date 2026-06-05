
(function () {
  if (sessionStorage.getItem('guestMode') !== 'true') return;
  const style = document.createElement('style');
  style.textContent = `
    #guest-modal-backdrop {
      position: fixed; inset: 0; z-index: 9999;
      background: rgba(135,206,235,0.18);
      backdrop-filter: blur(6px);
      display: flex; align-items: center; justify-content: center;
      animation: gmFadeIn 0.22s ease both;
    }
    @keyframes gmFadeIn { from{opacity:0} to{opacity:1} }
    #guest-modal {
      background: rgba(255,250,242,0.97);
      border: 2px solid rgba(109,205,210,0.35);
      border-radius: 28px;
      padding: 38px 40px 32px;
      max-width: 380px; width: 90%;
      text-align: center;
      box-shadow: 0 18px 60px rgba(109,205,210,0.22), 0 4px 18px rgba(129,130,99,0.14);
      animation: gmSlideUp 0.28s cubic-bezier(.34,1.56,.64,1) both;
    }
    @keyframes gmSlideUp { from{transform:translateY(28px);opacity:0} to{transform:translateY(0);opacity:1} }
    #guest-modal .gm-cat {
      width: 72px; height: 72px; object-fit: contain;
      margin-bottom: 10px;
      filter: drop-shadow(0 4px 12px rgba(109,205,210,0.28));
      image-rendering: pixelated;
    }
    #guest-modal h3 {
      font-size: 22px; font-weight: 800; color: #2a8a8f; margin: 0 0 6px;
    }
    #guest-modal p {
      font-size: 13.5px; color: #7c8a6e; line-height: 1.6; margin: 0 0 22px;
    }
    #guest-modal .gm-btns {
      display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;
    }
    #guest-modal .gm-btn-login {
      padding: 11px 28px; border-radius: 30px; font-size: 15px; font-weight: 700;
      background: #a8e7ea; border: 2px solid #4ab8bc; color: #2a5f62;
      cursor: pointer; transition: all .18s;
      box-shadow: 0 4px 14px rgba(168,231,234,.5); font-family: inherit;
    }
    #guest-modal .gm-btn-login:hover { background: #4ab8bc; color: #fff; transform: translateY(-2px); }
    #guest-modal .gm-btn-signup {
      padding: 11px 28px; border-radius: 30px; font-size: 15px; font-weight: 700;
      background: #fff0f5; border: 2px solid #f4a9b0; color: #b85c72;
      cursor: pointer; transition: all .18s; font-family: inherit;
    }
    #guest-modal .gm-btn-signup:hover { background: #f4a9b0; color: #fff; transform: translateY(-2px); }
    #guest-modal .gm-btn-cancel {
      margin-top: 12px; display: block; width: 100%;
      background: none; border: none; color: #a0a890;
      font-size: 12px; cursor: pointer; font-family: inherit; transition: color .15s;
    }
    #guest-modal .gm-btn-cancel:hover { color: #7c8a6e; }
    #guest-badge {
      position: fixed !important;
      bottom: 28px; right: 24px;
      z-index: 8888;
      background: rgba(255,250,242,0.97);
      border: 2px solid rgba(109,205,210,0.4);
      border-radius: 20px;
      padding: 14px 16px 13px;
      box-shadow: 0 8px 32px rgba(109,205,210,0.2), 0 2px 10px rgba(129,130,99,0.12);
      backdrop-filter: blur(12px);
      display: flex; flex-direction: column; gap: 10px;
      width: 215px;
      animation: badgeSlideIn 0.4s cubic-bezier(.34,1.56,.64,1) 0.3s both;
    }
    @keyframes badgeSlideIn {
      from { transform: translateX(70px); opacity: 0; }
      to   { transform: translateX(0);    opacity: 1; }
    }
    #guest-badge .gb-dismiss {
      position: absolute; top: 8px; right: 10px;
      background: none; border: none; color: #c8d0be;
      font-size: 12px; cursor: pointer; line-height: 1;
      transition: color .15s; font-family: inherit; padding: 2px 4px;
    }
    #guest-badge .gb-dismiss:hover { color: #8a9a7e; }
    #guest-badge .gb-top { display: flex; align-items: center; gap: 9px; }
    #guest-badge .gb-dot {
      width: 8px; height: 8px; border-radius: 50%;
      background: #f4a9b0; flex-shrink: 0;
      box-shadow: 0 0 6px rgba(244,169,176,0.7);
      animation: gbPulse 2s ease-in-out infinite;
    }
    @keyframes gbPulse {
      0%,100% { box-shadow: 0 0 6px rgba(244,169,176,0.7); }
      50%      { box-shadow: 0 0 14px rgba(244,169,176,1); }
    }
    #guest-badge .gb-label {
      font-size: 12px; font-weight: 700; color: #4a6a6e; line-height: 1.4;
    }
    #guest-badge .gb-label small {
      display: block; font-size: 11px; font-weight: 400; color: #a0a890; margin-top: 1px;
    }
    #guest-badge .gb-question {
      font-size: 12.5px; color: #5a7a6e; font-weight: 600;
      text-align: center; line-height: 1.5;
    }
    #guest-badge .gb-actions { display: flex; gap: 7px; }
    #guest-badge .gb-yes {
      flex: 1; padding: 8px 0; border-radius: 12px;
      background: #a8e7ea; border: 1.5px solid #4ab8bc; color: #2a5f62;
      font-size: 12px; font-weight: 700; cursor: pointer;
      transition: all .17s; font-family: inherit;
    }
    #guest-badge .gb-yes:hover {
      background: #4ab8bc; color: #fff; transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(74,184,188,0.35);
    }
    #guest-badge .gb-no {
      flex: 1; padding: 8px 0; border-radius: 12px;
      background: transparent; border: 1.5px solid rgba(129,130,99,0.22); color: #a0a890;
      font-size: 12px; font-weight: 600; cursor: pointer;
      transition: all .17s; font-family: inherit;
    }
    #guest-badge .gb-no:hover { background: rgba(129,130,99,0.07); color: #7c8a6e; }
  `;
  document.head.appendChild(style);
  function showModal() {
    if (sessionStorage.getItem('guestMode') !== 'true') return;
    if (document.getElementById('guest-modal-backdrop')) return;
    const backdrop = document.createElement('div');
    backdrop.id = 'guest-modal-backdrop';
    backdrop.innerHTML = `
      <div id="guest-modal">
        <img src="../assets/images/logo.png" class="gm-cat" id="gm-cat" alt="CareQuest logo">
        <h3>Hold on! 🌸</h3>
        <p>This feature is only available to registered users.<br>Create a free account, it only takes a second!</p>
        <div class="gm-btns">
          <button class="gm-btn-login" onclick="window.location.href='login.html'">🌸 Log In</button>
          <button class="gm-btn-signup" onclick="window.location.href='signup.html'">✨ Sign Up</button>
        </div>
        <button class="gm-btn-cancel" id="gm-cancel">Maybe later</button>
      </div>`;
    document.body.appendChild(backdrop);

    const frames = ['../assets/images/logo.png','../assets/images/logosquinting.png','../assets/images/logoeyesshut.png'];
    let cur = 0;
    const cat = document.getElementById('gm-cat');
    if (cat) {
      const iv = setInterval(() => { cur=(cur+1)%frames.length; cat.src=frames[cur]; }, 266);
      backdrop._catInterval = iv;
    }
    document.getElementById('gm-cancel').addEventListener('click', closeModal);
    backdrop.addEventListener('click', (ev) => { if (ev.target === backdrop) closeModal(); });
  }

  function closeModal() {
    const b = document.getElementById('guest-modal-backdrop');
    if (b) { if (b._catInterval) clearInterval(b._catInterval); b.remove(); }
  }

  const ACTION_KEYWORDS = [
    'save','add','submit','log','create','send','done',
    'complete','check','mark','delete','remove','clear',
    'update','confirm','record','track','✓','+'
  ];

  function isActionButton(el) {
    if (!el) return false;
    if (el.closest('a[href]')) return false;
    if (el.closest('#guest-modal-backdrop')) return false;
    if (el.closest('#guest-badge')) return false;
    const tag = el.tagName;
    const type = (el.type || '').toLowerCase();
    const isBtn = tag === 'BUTTON' || (tag === 'INPUT' && ['submit','button'].includes(type));
    if (!isBtn) return false;
    const combined = [el.textContent, el.value, el.id, el.className].join(' ').toLowerCase();
    return ACTION_KEYWORDS.some(k => combined.includes(k));
  }

  document.addEventListener('click', (e) => {
    if (sessionStorage.getItem('guestMode') !== 'true') return;
    if (e.target.closest('#guest-modal-backdrop')) return;
    if (e.target.closest('#guest-badge')) return;
    const btn = e.target.closest('button, input[type=submit], input[type=button]');
    if (btn && isActionButton(btn)) {
      e.preventDefault(); e.stopPropagation(); showModal();
    }
  }, true);

  const GUEST_BLOCKED_SELECTORS = [
    '.mood-btn','.habit-item','.relax-item','.task-add-btn','#add-task-btn',
    '#save-mood-btn','#save-journal-btn','#save-profile-btn','#add-goal-btn',
    '#clear-data-btn','[id*="save"]','[id*="add-"]'
  ];

  document.addEventListener('click', (e) => {
    if (sessionStorage.getItem('guestMode') !== 'true') return;
    if (e.target.closest('#guest-modal-backdrop')) return;
    if (e.target.closest('#guest-badge')) return;
    if (GUEST_BLOCKED_SELECTORS.some(sel => e.target.closest(sel))) {
      e.preventDefault(); e.stopPropagation(); showModal();
    }
  }, true);


  window.addEventListener('DOMContentLoaded', () => {
    if (sessionStorage.getItem('guestMode') !== 'true') return;
    const badge = document.createElement('div');
    badge.id = 'guest-badge';
    badge.innerHTML = `
      <button class="gb-dismiss" id="gb-dismiss">✕</button>
      <div class="gb-top">
        <div class="gb-dot"></div>
        <div class="gb-label">
          Browsing as Guest
          <small>Your data won't be saved</small>
        </div>
      </div>
      <div class="gb-question">Want to log in and save your progress? 🌸</div>
      <div class="gb-actions">
        <button class="gb-yes" onclick="window.location.href='login.html'">Yes! 🌸</button>
        <button class="gb-no" id="gb-no-btn">Not now</button>
      </div>`;
    document.body.appendChild(badge);

    document.getElementById('gb-dismiss').addEventListener('click', () => badge.remove());
    document.getElementById('gb-no-btn').addEventListener('click', () => badge.remove());
  });

})();