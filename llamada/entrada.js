/* =====================================================================
 * IPUE.LIVE - Capa visual morada para celular y navegador
 * 100% ASCII puro (con escapes \uXXXX) para evitar simbolos raros.
 * Flujo en 3 etapas identico en estructura a SMIX Call:
 *   1. Invitacion ("Listo para entrar")
 *   2. Elegir camara y microfono (oscuro total, cero blanco, #gowebcam
 *      morado ancho completo "COMENZAR", #videoMenu/#audioMenu/#headphonesDiv
 *      en espanol y completamente visibles)
 *   3. En llamada (#controlButtons con mic/cam/pantalla/girar/ajustes/colgar
 *      siempre visible y tocable JUSTO ENCIMA del dock inferior morado)
 * ===================================================================== */
(function () {
  'use strict';

  var LLAMADA_BRAND = 'IPUE.LIVE';
  var VDO_CREDIT_URL = 'https://github.com/steveseguin/vdo.ninja';
  var currentStage = 'welcome';
  var dockObserver = null;
  var pendingPermError = false;
  var warnHookInstalled = false;
  var camHiddenByUser = false;
  var FIREBASE_CONFIG = {
    projectId: 'company-aloe-m07pf',
    appId: '1:976753585974:web:09af3437bb3efcfc74cd97',
    apiKey: 'AIzaSyDQ9Fp30IytqX8ci8W4664yeYUJVC4RJCU',
    authDomain: 'company-aloe-m07pf.firebaseapp.com',
    storageBucket: 'company-aloe-m07pf.firebasestorage.app',
    messagingSenderId: '976753585974',
  };
  var FIRESTORE_DB_ID = 'ai-studio-appenblanco-5eb59e86-c0b0-4b4b-858a-157727c5426e';
  var STREAM_ID_RE = /^[a-zA-Z0-9_-]{12,64}$/;
  var chatBridge = {
    ready: false,
    sessionExists: false,
    loading: false,
    sending: false,
    db: null,
    fsMod: null,
    streamId: '',
    guestName: 'Invitado',
    lastSentId: '',
    lastSentText: '',
    unsubSession: null,
    unsubMessages: null,
  };

  var EMBEDDED_CSS =
    ':root{--lv-bg:#0b0d11;--lv-surface:#13161c;--lv-surface-2:#0d1017;--lv-dock-h:145px;--lv-font:"Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;}' +
    'html.lv-guest-mode,html.lv-guest-mode body,html.lv-guest-mode body.whitetheme,html.lv-guest-mode #main,html.lv-guest-mode #container-3,html.lv-guest-mode #container-3.card,html.lv-guest-mode #add_camera_inner,html.lv-guest-mode .container-inner,html.lv-guest-mode .card,html.lv-guest-mode #video-container,html.lv-guest-mode #stage,html.lv-guest-mode #gridlayout,html.lv-guest-mode #videogrid{background:#0b0d11!important;background-color:#0b0d11!important;color:#f4f4f5!important;font-family:var(--lv-font)!important;box-shadow:none!important;border:none!important;}' +
    'html.lv-guest-mode #header,html.lv-guest-mode #head,html.lv-guest-mode #add_camera,html.lv-guest-mode #consentWarning,html.lv-guest-mode .guest-tips,html.lv-guest-mode .guest-tip-list{display:none!important;}' +
    'html.lv-guest-mode body.lv-stage-precall{padding-top:56px!important;padding-bottom:calc(var(--lv-dock-h,145px) + 28px)!important;overflow-y:auto!important;min-height:100vh!important;min-height:100dvh!important;}' +
    'html.lv-guest-mode body.lv-stage-precall #container-3{width:100%!important;max-width:480px!important;margin:0 auto!important;padding:6px 12px 24px!important;height:auto!important;min-height:auto!important;overflow:visible!important;display:block!important;}' +
    'html.lv-guest-mode body.lv-stage-precall #add_camera_inner{width:100%!important;padding:8px 0 12px!important;margin:0!important;display:flex!important;flex-direction:column!important;align-items:center!important;gap:10px!important;}' +
    'html.lv-guest-mode body.lv-stage-precall #previewWebcam{width:100%!important;max-width:340px!important;max-height:240px!important;border-radius:14px!important;background:#13161c!important;border:1px solid rgba(139,92,246,.35)!important;object-fit:cover!important;margin:0 auto!important;}' +
    'html.lv-guest-mode #gowebcam,html.lv-guest-mode #startButton,html.lv-guest-mode button#gobutton,html.lv-guest-mode #joinRoomBtn,html.lv-guest-mode button.btn-success,html.lv-guest-mode #getPermissions{width:100%!important;max-width:430px!important;min-height:48px!important;padding:12px 20px!important;margin:4px auto!important;background:linear-gradient(135deg,#7c3aed,#8b5cf6)!important;background-color:#7c3aed!important;color:#fff!important;border:1px solid rgba(196,181,253,.78)!important;border-radius:12px!important;font-family:var(--lv-font)!important;font-size:16px!important;font-weight:800!important;letter-spacing:.04em!important;text-transform:uppercase!important;box-shadow:0 8px 22px rgba(124,58,237,.36)!important;cursor:pointer!important;}' +
    'html.lv-guest-mode #gowebcam[disabled]{opacity:.85!important;filter:saturate(.85)!important;text-transform:none!important;font-size:14.5px!important;}' +
    'html.lv-guest-mode #gowebcam *,html.lv-guest-mode #getPermissions *{color:#fff!important;}' +
    'html.lv-guest-mode #videoMenu,html.lv-guest-mode #audioMenu,html.lv-guest-mode #headphonesDiv,html.lv-guest-mode #headphonesDiv2,html.lv-guest-mode #videoSettings,html.lv-guest-mode #audioMenu2,html.lv-guest-mode #videoMenu2,html.lv-guest-mode .videoMenu,html.lv-guest-mode .audioMenu,html.lv-guest-mode #audioMenu.form-group,html.lv-guest-mode .cameraTip{width:100%!important;max-width:430px!important;box-sizing:border-box!important;background:#13161c!important;background-color:#13161c!important;border:1px solid rgba(139,92,246,.42)!important;border-radius:12px!important;padding:12px 14px!important;margin:0 auto!important;color:#f4f4f5!important;box-shadow:none!important;text-align:left!important;}' +
    'html.lv-guest-mode #videoMenu .title,html.lv-guest-mode #audioMenu .title,html.lv-guest-mode #headphonesDiv .title,html.lv-guest-mode #headphonesDiv2 .title,html.lv-guest-mode .audioMenu .title,html.lv-guest-mode .videoMenu .title,html.lv-guest-mode #audioMenu label,html.lv-guest-mode #videoMenu label,html.lv-guest-mode #headphonesDiv label,html.lv-guest-mode #videoSettings label,html.lv-guest-mode #videoMenu span,html.lv-guest-mode #audioMenu span,html.lv-guest-mode #headphonesDiv span,html.lv-guest-mode #videoSettings span{color:#f4f4f5!important;background:transparent!important;font-family:var(--lv-font)!important;}' +
    'html.lv-guest-mode #videoMenu .title,html.lv-guest-mode #audioMenu .title,html.lv-guest-mode #headphonesDiv .title,html.lv-guest-mode #headphonesDiv2 .title{display:flex!important;align-items:center!important;gap:8px!important;font-size:13px!important;font-weight:700!important;margin-bottom:8px!important;}' +
    'html.lv-guest-mode #videoMenu select,html.lv-guest-mode #audioMenu select,html.lv-guest-mode #headphonesDiv select,html.lv-guest-mode #headphonesDiv2 select,html.lv-guest-mode #videoSourceSelect,html.lv-guest-mode #outputSource,html.lv-guest-mode #outputSourceScreenshare,html.lv-guest-mode #audioSource,html.lv-guest-mode #videosource,html.lv-guest-mode body.lv-stage-precall select,html.lv-guest-mode body.lv-in-call select{width:100%!important;min-height:40px!important;padding:6px 12px!important;box-sizing:border-box!important;background:#0d1017!important;background-color:#0d1017!important;color:#f4f4f5!important;border:1px solid rgba(139,92,246,.45)!important;border-radius:9px!important;font-family:var(--lv-font)!important;font-size:13px!important;}' +
    'html.lv-guest-mode #videoMenu select option,html.lv-guest-mode #audioMenu select option,html.lv-guest-mode #headphonesDiv select option,html.lv-guest-mode body.lv-stage-precall select option,html.lv-guest-mode body.lv-in-call select option{background-color:#0d1017!important;color:#f4f4f5!important;}' +
    'html.lv-guest-mode #videoMenu>span{display:flex!important;align-items:center!important;gap:8px!important;width:100%!important;}' +
    'html.lv-guest-mode #gear_webcam{color:#ddd6fe!important;padding:6px!important;cursor:pointer!important;flex-shrink:0!important;}' +
    'html.lv-guest-mode #audioMenu ul,html.lv-guest-mode #audioMenu li{background:#0d1017!important;color:#f4f4f5!important;border-color:rgba(139,92,246,.35)!important;border-radius:9px!important;}' +
    'html.lv-guest-mode .testtonebutton{margin-left:auto!important;padding:4px 12px!important;border-radius:8px!important;background:rgba(124,58,237,.24)!important;border:1px solid rgba(167,139,250,.65)!important;color:#ddd6fe!important;font-family:var(--lv-font)!important;font-size:12px!important;font-weight:700!important;cursor:pointer!important;}' +
    'html.lv-guest-mode body.lv-in-call{padding-top:54px!important;padding-bottom:calc(var(--lv-dock-h,170px) + 74px)!important;overflow:hidden!important;}' +
    'html.lv-guest-mode body.lv-in-call #controlButtons,html.lv-guest-mode body.lv-in-call #controls{position:fixed!important;left:0!important;right:0!important;bottom:calc(var(--lv-dock-h,170px) + 12px)!important;top:auto!important;z-index:2147483460!important;width:100%!important;display:flex!important;justify-content:center!important;pointer-events:none!important;background:transparent!important;}' +
    'html.lv-guest-mode body.lv-in-call #controlButtons #subControlButtons,html.lv-guest-mode body.lv-in-call #subControlButtons{pointer-events:auto!important;display:inline-flex!important;align-items:center!important;gap:6px!important;padding:7px 10px!important;border-radius:14px!important;background:rgba(19,22,28,.94)!important;border:1px solid rgba(139,92,246,.4)!important;box-shadow:0 10px 28px rgba(0,0,0,.65)!important;backdrop-filter:blur(10px)!important;}' +
    '#lv-welcome-overlay,#lv-welcome-overlay *,#lv-topbar-fixed,#lv-topbar-fixed *,#lv-incall-dock,#lv-incall-dock *,#lv-tally-banner{box-sizing:border-box!important;font-family:var(--lv-font)!important;}' +
    '.lv-hidden{display:none!important;}' +
    '#lv-welcome-overlay{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;z-index:2147483640!important;background:radial-gradient(circle at 18% 0%,rgba(124,58,237,.28),transparent 48%),radial-gradient(circle at 86% 96%,rgba(109,40,217,.24),transparent 46%),#0b0d11!important;color:#f4f4f5!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:flex-start!important;overflow-y:auto!important;-webkit-overflow-scrolling:touch!important;padding:14px 14px 28px!important;margin:0!important;text-align:left!important;}' +
    '#lv-topbar-fixed{position:fixed!important;top:0!important;left:0!important;right:0!important;z-index:2147483500!important;background:rgba(11,13,17,.96)!important;border-bottom:1px solid rgba(139,92,246,.3)!important;backdrop-filter:blur(10px)!important;display:flex!important;justify-content:center!important;padding:0 12px!important;}' +
    '#lv-welcome-overlay .lv-topbar,#lv-topbar-fixed .lv-topbar{width:100%!important;max-width:460px!important;display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;padding:10px 2px!important;margin:0!important;background:transparent!important;border:none!important;}' +
    '.lv-brand{display:inline-flex!important;flex-direction:row!important;align-items:center!important;gap:9px!important;font-weight:700!important;font-size:15px!important;line-height:1!important;color:#f4f4f5!important;margin:0!important;}' +
    '.lv-brand-badge{width:28px!important;height:28px!important;min-width:28px!important;border-radius:9px!important;background:linear-gradient(135deg,#7c3aed,#8b5cf6)!important;box-shadow:0 4px 14px rgba(124,58,237,.45)!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;color:#fff!important;font-size:12px!important;}' +
    '.lv-status-pill{display:inline-flex!important;flex-direction:row!important;align-items:center!important;gap:6px!important;padding:6px 12px!important;border-radius:999px!important;background:rgba(124,58,237,.2)!important;border:1px solid rgba(139,92,246,.46)!important;color:#ddd6fe!important;font-size:11px!important;font-weight:600!important;white-space:nowrap!important;}' +
    '.lv-status-pill.lv-pill-solid{background:linear-gradient(135deg,#7c3aed,#8b5cf6)!important;border-color:#c4b5fd!important;color:#fff!important;font-weight:700!important;box-shadow:0 4px 16px rgba(124,58,237,.42)!important;}' +
    '.lv-status-dot{width:7px!important;height:7px!important;min-width:7px!important;border-radius:999px!important;background:#a78bfa!important;display:inline-block!important;}' +
    '.lv-status-dot.lv-dot-live{background:#fb7185!important;box-shadow:0 0 0 2px rgba(251,113,133,.35)!important;}' +
    '.lv-card{width:100%!important;max-width:460px!important;background:#13161c!important;border:1px solid rgba(139,92,246,.42)!important;border-radius:20px!important;padding:22px 20px!important;margin:0!important;box-shadow:0 18px 48px rgba(0,0,0,.55)!important;text-align:left!important;}' +
    '.lv-eyebrow{display:block!important;font-size:11px!important;font-weight:700!important;text-transform:uppercase!important;letter-spacing:.09em!important;color:#a78bfa!important;margin:0 0 8px!important;}' +
    '.lv-title{display:block!important;font-size:22px!important;line-height:1.24!important;font-weight:800!important;letter-spacing:-.02em!important;margin:0 0 18px!important;color:#fff!important;}' +
    '.lv-steps{display:flex!important;flex-direction:column!important;gap:14px!important;margin:0 0 18px!important;padding:0!important;list-style:none!important;}' +
    '.lv-step{display:flex!important;flex-direction:row!important;align-items:flex-start!important;gap:12px!important;padding:0 0 14px!important;margin:0!important;border:none!important;border-bottom:1px solid rgba(255,255,255,.08)!important;list-style:none!important;}' +
    '.lv-step::marker{content:""!important;display:none!important;}' +
    '.lv-step:last-child{border-bottom:none!important;padding-bottom:0!important;}' +
    '.lv-step-num{width:28px!important;height:28px!important;min-width:28px!important;border-radius:999px!important;background:rgba(124,58,237,.24)!important;border:1px solid rgba(167,139,250,.68)!important;color:#ddd6fe!important;font-size:12px!important;font-weight:700!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;flex-shrink:0!important;margin-top:2px!important;}' +
    '.lv-step-title{display:block!important;font-size:14px!important;font-weight:700!important;color:#fff!important;margin:0 0 3px!important;}' +
    '.lv-step-desc{display:block!important;font-size:12.5px!important;line-height:1.45!important;color:#a1a1aa!important;margin:0!important;}' +
    '.lv-notice{display:block!important;background:#0d1017!important;border:1px solid rgba(139,92,246,.36)!important;border-radius:12px!important;padding:12px 14px!important;font-size:12px!important;line-height:1.48!important;color:#e4e4e7!important;margin:0 0 16px!important;}' +
    '.lv-cta{display:block!important;width:100%!important;height:48px!important;border-radius:13px!important;border:1px solid rgba(196,181,253,.72)!important;background:linear-gradient(135deg,#7c3aed,#8b5cf6)!important;color:#fff!important;font-size:15px!important;font-weight:700!important;cursor:pointer!important;margin:0!important;padding:0 16px!important;box-shadow:0 10px 26px rgba(124,58,237,.42)!important;}' +
    '.lv-hint{display:block!important;margin:12px 0 0!important;font-size:11.5px!important;line-height:1.45!important;color:#a1a1aa!important;text-align:center!important;}' +
    '#lv-incall-dock{position:fixed!important;left:0!important;right:0!important;bottom:0!important;z-index:2147483400!important;background:rgba(11,13,17,.96)!important;border-top:1px solid rgba(139,92,246,.34)!important;padding:8px 14px 10px!important;display:flex!important;flex-direction:column!important;align-items:center!important;backdrop-filter:blur(10px)!important;}' +
    '#lv-incall-dock.lv-compact .lv-incall-only{display:none!important;}' +
    '.lv-dock-inner{width:100%!important;max-width:460px!important;display:flex!important;flex-direction:column!important;gap:6px!important;}' +
    '.lv-headset-note{display:block!important;margin:0!important;font-size:11.5px!important;line-height:1.35!important;color:#d4d4d8!important;}' +
    '.lv-state-pills{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;flex-wrap:wrap!important;gap:8px!important;}' +
    '.lv-state-pill{display:inline-flex!important;align-items:center!important;justify-content:center!important;padding:6px 13px!important;margin:0!important;border-radius:999px!important;background:rgba(124,58,237,.2)!important;border:1px solid #a78bfa!important;color:#ddd6fe!important;font-size:11.5px!important;font-weight:700!important;cursor:pointer!important;}' +
    '.lv-state-pill.lv-off{background:rgba(39,39,42,.72)!important;border-color:#52525b!important;color:#a1a1aa!important;}' +
    '.lv-state-caption{display:block!important;margin:0!important;text-align:center!important;font-size:10.5px!important;color:#a1a1aa!important;}' +
    '.lv-fullscreen-wide{display:block!important;width:100%!important;height:36px!important;margin:0!important;padding:0 12px!important;border-radius:10px!important;background:#13161c!important;border:1px solid rgba(139,92,246,.42)!important;color:#fff!important;font-size:12.5px!important;font-weight:700!important;cursor:pointer!important;}' +
    '#lv-tally-banner{position:fixed!important;top:56px!important;left:12px!important;z-index:2147483450!important;display:inline-flex!important;align-items:center!important;gap:7px!important;padding:6px 12px!important;border-radius:999px!important;font-size:11.5px!important;font-weight:700!important;background:rgba(19,22,28,.94)!important;border:1px solid rgba(139,92,246,.45)!important;color:#ddd6fe!important;backdrop-filter:blur(8px)!important;box-shadow:0 6px 20px rgba(0,0,0,.45)!important;pointer-events:none!important;}' +
    '#lv-tally-banner.lv-preview{background:rgba(6,78,59,.94)!important;border-color:#34d399!important;color:#ecfdf5!important;}' +
    '#lv-tally-banner.lv-live{background:rgba(225,29,72,.96)!important;border-color:#fda4af!important;color:#fff!important;text-transform:uppercase!important;}' +
    '.lv-footer{display:block!important;width:100%!important;max-width:460px!important;margin:6px 0 0!important;padding:6px 0 0!important;border-top:1px solid rgba(255,255,255,.08)!important;text-align:center!important;font-size:10px!important;line-height:1.4!important;color:#a1a1aa!important;}' +
    '.lv-footer a{color:#a78bfa!important;text-decoration:underline!important;}' +
    '#lv-precall-guide{width:calc(100% - 24px)!important;max-width:430px!important;margin:10px auto 12px!important;padding:16px 16px 14px!important;background:#13161c!important;border:1px solid rgba(139,92,246,.42)!important;border-radius:16px!important;color:#f4f4f5!important;box-shadow:0 12px 34px rgba(0,0,0,.48)!important;text-align:left!important;box-sizing:border-box!important;font-family:var(--lv-font)!important;}' +
    '#lv-precall-guide .lv-guide-brand{display:inline-flex!important;align-items:center!important;gap:8px!important;font-size:13px!important;font-weight:700!important;color:#ddd6fe!important;margin:0 0 8px!important;}' +
    '#lv-precall-guide .lv-guide-title{display:block!important;font-size:19px!important;line-height:1.24!important;font-weight:800!important;color:#fff!important;margin:0 0 6px!important;}' +
    '#lv-precall-guide .lv-guide-sub{display:block!important;font-size:12.5px!important;line-height:1.45!important;color:#a1a1aa!important;margin:0 0 12px!important;}' +
    '#lv-precall-guide .lv-guide-sub strong{color:#c4b5fd!important;}' +
    '#lv-precall-guide .lv-guide-box{background:#0d1017!important;border:1px solid rgba(139,92,246,.34)!important;border-radius:12px!important;padding:11px 12px!important;}' +
    '#lv-precall-guide .lv-guide-box-title{display:block!important;font-size:10.5px!important;font-weight:800!important;letter-spacing:.08em!important;text-transform:uppercase!important;color:#a78bfa!important;margin:0 0 6px!important;}' +
    '#lv-precall-guide ul{margin:0!important;padding-left:16px!important;display:flex!important;flex-direction:column!important;gap:5px!important;}' +
    '#lv-precall-guide li{font-size:11.8px!important;line-height:1.42!important;color:#d4d4d8!important;}' +
    'html.lv-guest-mode #modalBackdrop,html.lv-guest-mode .modalBackdrop{background:rgba(5,6,10,.8)!important;backdrop-filter:blur(6px)!important;}' +
    'html.lv-guest-mode .alertModal,html.lv-guest-mode #alertModal{background:transparent!important;box-shadow:none!important;}' +
    'html.lv-guest-mode .alertModalInner{background:#13161c!important;background-color:#13161c!important;color:#f4f4f5!important;border:1px solid rgba(139,92,246,.5)!important;border-radius:18px!important;box-shadow:0 22px 54px rgba(0,0,0,.7)!important;font-family:var(--lv-font)!important;}' +
    'html.lv-guest-mode .alertModalMessage,html.lv-guest-mode #alertModalMessage{color:#e4e4e7!important;font-family:var(--lv-font)!important;}' +
    'html.lv-guest-mode .alertModalInner a{color:#a78bfa!important;}' +
    'html.lv-guest-mode .modalClose{color:#a1a1aa!important;}' +
    'html.lv-guest-mode .modalClose:hover{color:#fff!important;}' +
    '#lv-perm-modal,#lv-perm-modal *{box-sizing:border-box!important;font-family:var(--lv-font)!important;}' +
    '#lv-perm-modal{position:fixed!important;inset:0!important;z-index:2147483645!important;background:rgba(5,6,10,.84)!important;backdrop-filter:blur(8px)!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:18px!important;}' +
    '#lv-perm-modal .lv-perm-card{width:100%!important;max-width:400px!important;background:#13161c!important;border:1px solid rgba(139,92,246,.55)!important;border-radius:20px!important;padding:22px 20px 18px!important;color:#f4f4f5!important;box-shadow:0 24px 60px rgba(0,0,0,.72)!important;text-align:left!important;}' +
    '#lv-perm-modal .lv-perm-brand{display:inline-flex!important;align-items:center!important;gap:8px!important;font-size:13px!important;font-weight:700!important;color:#ddd6fe!important;margin:0 0 10px!important;}' +
    '#lv-perm-modal .lv-perm-title{display:block!important;font-size:19px!important;line-height:1.25!important;font-weight:800!important;color:#fff!important;margin:0 0 8px!important;}' +
    '#lv-perm-modal .lv-perm-desc{display:block!important;font-size:13px!important;line-height:1.5!important;color:#d4d4d8!important;margin:0 0 12px!important;}' +
    '#lv-perm-modal .lv-perm-tips{background:#0d1017!important;border:1px solid rgba(139,92,246,.32)!important;border-radius:12px!important;padding:10px 12px!important;margin:0 0 14px!important;}' +
    '#lv-perm-modal .lv-perm-tips ul{margin:0!important;padding-left:16px!important;display:flex!important;flex-direction:column!important;gap:5px!important;}' +
    '#lv-perm-modal .lv-perm-tips li{font-size:12px!important;line-height:1.42!important;color:#a1a1aa!important;}' +
    '#lv-perm-modal .lv-perm-status{display:block!important;min-height:16px!important;font-size:12px!important;line-height:1.4!important;color:#c4b5fd!important;margin:0 0 12px!important;}' +
    '#lv-perm-modal .lv-perm-actions{display:flex!important;flex-direction:column!important;gap:8px!important;}' +
    '#lv-perm-modal .lv-perm-retry{display:block!important;width:100%!important;min-height:46px!important;padding:10px 16px!important;border-radius:12px!important;border:1px solid rgba(196,181,253,.78)!important;background:linear-gradient(135deg,#7c3aed,#8b5cf6)!important;color:#fff!important;font-size:14.5px!important;font-weight:800!important;cursor:pointer!important;box-shadow:0 8px 22px rgba(124,58,237,.36)!important;}' +
    '#lv-perm-modal .lv-perm-retry[disabled]{opacity:.7!important;cursor:wait!important;}' +
    '#lv-perm-modal .lv-perm-close{display:block!important;width:100%!important;min-height:38px!important;padding:8px 14px!important;border-radius:10px!important;border:1px solid rgba(255,255,255,.14)!important;background:#0d1017!important;color:#d4d4d8!important;font-size:13px!important;font-weight:600!important;cursor:pointer!important;}' +
    '.lv-chat-box{width:100%!important;display:flex!important;flex-direction:column!important;gap:5px!important;margin:2px 0!important;padding:8px 9px!important;border-radius:12px!important;background:#0d1017!important;border:1px solid rgba(139,92,246,.36)!important;}' +
    '.lv-chat-title{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;margin:0!important;font-size:11px!important;font-weight:700!important;color:#ddd6fe!important;}' +
    '.lv-studio-reply{display:flex!important;flex-direction:column!important;gap:2px!important;padding:6px 8px!important;border-radius:9px!important;background:rgba(124,58,237,.18)!important;border:1px solid rgba(167,139,250,.5)!important;color:#f4f4f5!important;font-size:11.5px!important;line-height:1.35!important;word-break:break-word!important;}' +
    '.lv-studio-reply-label{font-size:10px!important;font-weight:800!important;text-transform:uppercase!important;letter-spacing:.06em!important;color:#c4b5fd!important;}' +
    '.lv-chat-row{display:flex!important;flex-direction:row!important;align-items:center!important;gap:6px!important;width:100%!important;}' +
    '.lv-chat-input{flex:1 1 auto!important;min-width:0!important;height:36px!important;padding:0 11px!important;margin:0!important;border-radius:9px!important;background:#13161c!important;background-color:#13161c!important;border:1px solid rgba(139,92,246,.45)!important;color:#f4f4f5!important;font-family:var(--lv-font)!important;font-size:12.5px!important;outline:none!important;}' +
    '.lv-chat-input::placeholder{color:#71717a!important;}' +
    '.lv-chat-input:focus{border-color:#c4b5fd!important;box-shadow:0 0 0 2px rgba(139,92,246,.25)!important;}' +
    '.lv-chat-send{flex:0 0 auto!important;height:36px!important;padding:0 14px!important;margin:0!important;border-radius:9px!important;background:linear-gradient(135deg,#7c3aed,#8b5cf6)!important;border:1px solid rgba(196,181,253,.72)!important;color:#fff!important;font-family:var(--lv-font)!important;font-size:12.5px!important;font-weight:700!important;cursor:pointer!important;white-space:nowrap!important;}' +
    '.lv-chat-send[disabled]{opacity:.55!important;cursor:not-allowed!important;}' +
    '.lv-chat-receipt{display:flex!important;flex-direction:row!important;align-items:baseline!important;justify-content:space-between!important;gap:8px!important;padding:2px 2px 0!important;font-size:11px!important;line-height:1.35!important;}' +
    '.lv-chat-receipt-text{color:#e4e4e7!important;font-weight:500!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;max-width:52%!important;}' +
    '.lv-chat-receipt-status{color:#a1a1aa!important;font-weight:600!important;white-space:nowrap!important;text-align:right!important;}' +
    '.lv-chat-receipt-status.lv-acked{color:#34d399!important;}' +
    '.lv-chat-receipt-status.lv-err{color:#fda4af!important;}' +
    '#lv-cam-privacy-veil{position:fixed!important;top:56px!important;left:12px!important;right:12px!important;bottom:calc(var(--lv-dock-h,190px) + 66px)!important;z-index:2147483420!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:8px!important;padding:20px!important;border-radius:16px!important;background:rgba(11,13,17,.94)!important;border:1px solid rgba(251,191,36,.45)!important;text-align:center!important;pointer-events:none!important;box-sizing:border-box!important;font-family:var(--lv-font)!important;}' +
    '#lv-cam-privacy-veil.lv-hidden{display:none!important;}' +
    '#lv-cam-privacy-veil .lv-veil-title{margin:0!important;font-size:18px!important;font-weight:800!important;color:#fef3c7!important;}' +
    '#lv-cam-privacy-veil .lv-veil-desc{margin:0!important;max-width:300px!important;font-size:12.5px!important;line-height:1.45!important;color:#d4d4d8!important;}' +
    '.lv-state-pill.lv-cam-hidden{background:rgba(245,158,11,.2)!important;border-color:#fbbf24!important;color:#fef3c7!important;}';

  function syncDockHeight() {
    var dock = document.getElementById('lv-incall-dock');
    if (!dock) return;
    var h = Math.ceil(dock.getBoundingClientRect().height || dock.offsetHeight || 145);
    document.documentElement.style.setProperty('--lv-dock-h', h + 'px');
  }

  function translateSetupLabels() {
    var map = [
      ['#gowebcam [data-translate="waiting-for-camera"]', 'Esperando a la c\u00e1mara...'],
      ['#gowebcam span', function (t) {
        var u = t.trim().toUpperCase();
        if (u === 'START') return 'COMENZAR';
        if (u.indexOf('WAITING FOR CAMERA') !== -1) return 'Esperando a la c\u00e1mara...';
        return null;
      }],
      ['#getPermissions [data-translate="ask-for-permissions"]', 'Permitir c\u00e1mara y micr\u00f3fono'],
      ['[data-translate="video-source"]', ' Fuente de v\u00eddeo'],
      ['[data-translate="select-audio-source"]', ' Seleccionar fuentes de audio'],
      ['[data-translate="audio-sources"]', ' Seleccionar fuentes de audio'],
      ['[data-translate="select-output-source"]', ' Destino de la salida de audio'],
      ['[data-translate="no-audio"]', ' Sin audio'],
      ['.testtonebutton', 'Probar'],
    ];

    for (var i = 0; i < map.length; i++) {
      var nodes = document.querySelectorAll(map[i][0]);
      var val = map[i][1];
      for (var j = 0; j < nodes.length; j++) {
        var node = nodes[j];
        if (typeof val === 'function') {
          var next = val(node.textContent || '');
          if (next && node.textContent !== next) node.textContent = next;
        } else if (node.textContent !== val) {
          node.textContent = val;
        }
      }
    }

    var startBtn = document.getElementById('gowebcam');
    if (startBtn && startBtn.childNodes.length === 1 && startBtn.firstChild.nodeType === 3) {
      var txt = (startBtn.textContent || '').trim().toUpperCase();
      if (txt === 'START') startBtn.textContent = 'COMENZAR';
      else if (txt.indexOf('WAITING FOR CAMERA') !== -1) startBtn.textContent = 'Esperando a la c\u00e1mara...';
    }
  }

  function preventAutoTranslate() {
    var html = document.documentElement;
    if (html) {
      html.setAttribute('lang', 'es');
      html.setAttribute('translate', 'no');
    }
    if (!document.getElementById('lv-notranslate-meta')) {
      var meta = document.createElement('meta');
      meta.id = 'lv-notranslate-meta';
      meta.name = 'google';
      meta.content = 'notranslate';
      (document.head || document.documentElement).appendChild(meta);
    }
  }

  function injectStyles() {
    if (!document.getElementById('lv-font-link')) {
      var font = document.createElement('link');
      font.id = 'lv-font-link';
      font.rel = 'stylesheet';
      font.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
      (document.head || document.documentElement).appendChild(font);
    }
    var style = document.getElementById('lv-injected-css');
    if (!style) {
      style = document.createElement('style');
      style.id = 'lv-injected-css';
      style.type = 'text/css';
    }
    style.textContent = EMBEDDED_CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function getParam(key) {
    try {
      var hash = window.location.hash ? window.location.hash.slice(1) : '';
      var hashParams = new URLSearchParams(hash);
      if (hashParams.has(key)) return hashParams.get(key) || '';
      var qs = new URLSearchParams(window.location.search);
      return qs.get(key) || '';
    } catch (_) {
      return '';
    }
  }

  function sanitizeLabel(raw) {
    if (!raw) return 'Invitado';
    try {
      return decodeURIComponent(raw).replace(/[<>]/g, '').trim().slice(0, 60) || 'Invitado';
    } catch (_) {
      return 'Invitado';
    }
  }

  function isGuestPushMode() {
    var hash = window.location.hash || '';
    var search = window.location.search || '';
    var combined = hash + '&' + search;
    return /(^|[?&#])push=/.test(combined) || /(^|[?&#])webcam([=&#]|$)/.test(combined);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === 'string') node.textContent = text;
    return node;
  }

  function buildFooter() {
    var footer = el('footer', 'lv-footer notranslate');
    footer.setAttribute('translate', 'no');
    footer.appendChild(document.createTextNode('Video punto a punto con '));

    var vdoLink = el('a', '', 'VDO.Ninja v30.2');
    vdoLink.href = VDO_CREDIT_URL;
    vdoLink.target = '_blank';
    vdoLink.rel = 'noopener noreferrer';
    footer.appendChild(vdoLink);

    footer.appendChild(
      document.createTextNode(
        ', software libre (AGPL-3.0) de Steve Seguin. Este sitio no est\u00e1 afiliado a VDO.Ninja. '
      )
    );

    var licLink = el('a', '', 'Licencia y c\u00f3digo fuente');
    licLink.href = VDO_CREDIT_URL + '/blob/v30.2/AGPLv3.md';
    licLink.target = '_blank';
    licLink.rel = 'noopener noreferrer';
    footer.appendChild(licLink);

    return footer;
  }

  function buildTopBar(statusText, isSolidLive) {
    var bar = el('header', 'lv-topbar notranslate');
    bar.setAttribute('translate', 'no');

    var brand = el('div', 'lv-brand');
    var badge = el('span', 'lv-brand-badge', '\u25b6');
    badge.setAttribute('aria-hidden', 'true');
    brand.appendChild(badge);
    brand.appendChild(el('span', '', LLAMADA_BRAND));

    var pill = el('span', isSolidLive ? 'lv-status-pill lv-pill-solid' : 'lv-status-pill');
    var dot = el('span', isSolidLive ? 'lv-status-dot lv-dot-live' : 'lv-status-dot');
    dot.setAttribute('aria-hidden', 'true');
    pill.appendChild(dot);
    pill.appendChild(el('span', '', statusText));

    bar.appendChild(brand);
    bar.appendChild(pill);
    return bar;
  }

  function updateFixedTopBar(statusText, isSolidLive) {
    var holder = document.getElementById('lv-topbar-fixed');
    if (!holder) {
      holder = el('div', 'notranslate');
      holder.id = 'lv-topbar-fixed';
      holder.setAttribute('translate', 'no');
      document.body.appendChild(holder);
    }
    while (holder.firstChild) holder.removeChild(holder.firstChild);
    holder.appendChild(buildTopBar(statusText, isSolidLive));
  }

  function setTallyState(state) {
    if (currentStage !== 'incall') return;
    var banner = document.getElementById('lv-tally-banner');
    if (state === 'live' || state === 'program') {
      if (!banner) {
        banner = el('div', 'notranslate');
        banner.id = 'lv-tally-banner';
        banner.setAttribute('translate', 'no');
        document.body.appendChild(banner);
      }
      banner.className = 'notranslate lv-live';
      banner.textContent = '\u25cf USTED EST\u00c1 AL AIRE';
      updateFixedTopBar('Al aire \u00b7 llega el retorno', true);
    } else if (state === 'preview') {
      if (!banner) {
        banner = el('div', 'notranslate');
        banner.id = 'lv-tally-banner';
        banner.setAttribute('translate', 'no');
        document.body.appendChild(banner);
      }
      banner.className = 'notranslate lv-preview';
      banner.textContent = '\u25cf En Preview: entra en instantes';
      updateFixedTopBar('En vista previa', true);
    } else {
      if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
      updateFixedTopBar('C\u00e1mara lista. Esperando al estudio', false);
    }
  }

  function clickVdoButton(selector) {
    var btn = document.querySelector(selector);
    if (btn && typeof btn.click === 'function') {
      btn.click();
      return true;
    }
    return false;
  }

  function buildDock() {
    if (document.getElementById('lv-incall-dock')) return;

    var dock = el('section', 'notranslate lv-compact');
    dock.id = 'lv-incall-dock';
    dock.setAttribute('translate', 'no');

    var inner = el('div', 'lv-dock-inner');

    inner.appendChild(
      el(
        'p',
        'lv-headset-note',
        '\u00bfAuriculares puestos? El retorno del estudio ocupa la pantalla; usted queda en la esquina.'
      )
    );

    var isInterpreterRole = getParam('role') === 'interpreter';
    var micOn = true;

    function ensurePrivacyVeil() {
      var veil = document.getElementById('lv-cam-privacy-veil');
      if (!veil) {
        veil = el('div', 'notranslate lv-hidden');
        veil.id = 'lv-cam-privacy-veil';
        veil.setAttribute('translate', 'no');
        veil.appendChild(el('p', 'lv-veil-title', 'C\u00e1mara oculta'));
        veil.appendChild(
          el(
            'p',
            'lv-veil-desc',
            'Su video est\u00e1 tapado. Toque "Activar c\u00e1mara" cuando desee volver a mostrarse.'
          )
        );
        document.body.appendChild(veil);
      }
      return veil;
    }

    function applyCameraPrivacy(hidden) {
      camHiddenByUser = Boolean(hidden);
      var veil = ensurePrivacyVeil();
      veil.classList.toggle('lv-hidden', !camHiddenByUser);

      var videos = document.querySelectorAll('video');
      for (var i = 0; i < videos.length; i++) {
        var v = videos[i];
        var isLocal =
          v.id === 'previewWebcam' ||
          v.muted === true ||
          v.classList.contains('localvideo') ||
          v.getAttribute('data-local') === 'true';
        if (!isLocal || !v.srcObject || typeof v.srcObject.getVideoTracks !== 'function') {
          continue;
        }
        var tracks = v.srcObject.getVideoTracks();
        for (var j = 0; j < tracks.length; j++) {
          try {
            tracks[j].enabled = !camHiddenByUser;
          } catch (_) {}
        }
      }

      var pill = document.getElementById('lv-cam-pill');
      if (pill) {
        pill.textContent = camHiddenByUser ? 'Activar c\u00e1mara' : 'Ocultar c\u00e1mara';
        pill.classList.toggle('lv-cam-hidden', camHiddenByUser);
      }
    }

    var pillsRow = el('div', 'lv-state-pills lv-incall-only');
    var camPill = el('button', 'lv-state-pill', 'Ocultar c\u00e1mara');
    camPill.type = 'button';
    camPill.id = 'lv-cam-pill';
    camPill.addEventListener('click', function () {
      var nextHidden = !camHiddenByUser;
      applyCameraPrivacy(nextHidden);
      var vdoBtn = document.querySelector('#mutevideobutton, #videomute, #toggleCameraButton, [data-action="video"]');
      if (vdoBtn && typeof vdoBtn.click === 'function') {
        var alreadyMuted =
          vdoBtn.classList.contains('red') ||
          vdoBtn.classList.contains('muted') ||
          vdoBtn.getAttribute('aria-pressed') === 'true';
        if (alreadyMuted !== nextHidden) {
          vdoBtn.click();
        }
      }
    });

    var micPill = el('button', 'lv-state-pill', 'Micr\u00f3fono encendido');
    micPill.type = 'button';
    micPill.id = 'lv-mic-pill';
    micPill.addEventListener('click', function () {
      if (!clickVdoButton('#mutebutton, #mutetoggle, #toggleAudioButton, [data-action="audio"]')) {
        micOn = !micOn;
        micPill.textContent = micOn ? 'Micr\u00f3fono encendido' : 'Micr\u00f3fono silenciado';
        micPill.classList.toggle('lv-off', !micOn);
      }
    });

    pillsRow.appendChild(camPill);
    if (!isInterpreterRole) {
      pillsRow.appendChild(micPill);
    }
    inner.appendChild(pillsRow);

    inner.appendChild(
      el(
        'p',
        'lv-state-caption lv-incall-only',
        isInterpreterRole
          ? 'Modo int\u00e9rprete \u00b7 sin micr\u00f3fono al aire \u00b7 toque Ocultar c\u00e1mara cuando necesite'
          : 'El estudio puede encenderlos y apagarlos'
      )
    );

    var chatBox = el('div', 'lv-chat-box lv-incall-only');
    chatBox.id = 'lv-chat-box';

    var chatTitle = el('p', 'lv-chat-title', 'Escribir al estudio');
    chatBox.appendChild(chatTitle);

    var studioReplyBox = el('div', 'lv-studio-reply lv-hidden');
    studioReplyBox.id = 'lv-studio-reply';
    var studioReplyLabel = el('span', 'lv-studio-reply-label', 'Estudio');
    var studioReplyText = el('span', '');
    studioReplyText.id = 'lv-studio-reply-text';
    studioReplyBox.appendChild(studioReplyLabel);
    studioReplyBox.appendChild(studioReplyText);
    chatBox.appendChild(studioReplyBox);

    var chatRow = el('div', 'lv-chat-row');
    var chatInput = document.createElement('input');
    chatInput.type = 'text';
    chatInput.id = 'lv-chat-input';
    chatInput.className = 'lv-chat-input';
    chatInput.maxLength = 500;
    chatInput.placeholder = 'Un mensaje para el estudio';
    chatInput.setAttribute('autocomplete', 'off');
    chatInput.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        sendGuestChatMessage();
      }
    });

    var chatSend = el('button', 'lv-chat-send', 'Enviar');
    chatSend.type = 'button';
    chatSend.id = 'lv-chat-send';
    chatSend.addEventListener('click', sendGuestChatMessage);

    chatRow.appendChild(chatInput);
    chatRow.appendChild(chatSend);
    chatBox.appendChild(chatRow);

    var receiptRow = el('div', 'lv-chat-receipt lv-hidden');
    receiptRow.id = 'lv-chat-receipt';
    var receiptText = el('span', 'lv-chat-receipt-text', '');
    receiptText.id = 'lv-chat-receipt-text';
    var receiptStatus = el('span', 'lv-chat-receipt-status', '');
    receiptStatus.id = 'lv-chat-receipt-status';
    receiptRow.appendChild(receiptText);
    receiptRow.appendChild(receiptStatus);
    chatBox.appendChild(receiptRow);

    inner.appendChild(chatBox);

    var fsBtn = el('button', 'lv-fullscreen-wide', 'Pantalla completa');
    fsBtn.type = 'button';
    fsBtn.addEventListener('click', function () {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen &&
          document.documentElement.requestFullscreen().catch(function () {});
        fsBtn.textContent = 'Salir de pantalla completa';
      } else {
        document.exitFullscreen && document.exitFullscreen().catch(function () {});
        fsBtn.textContent = 'Pantalla completa';
      }
    });
    inner.appendChild(fsBtn);

    inner.appendChild(buildFooter());
    dock.appendChild(inner);
    document.body.appendChild(dock);

    if (typeof ResizeObserver !== 'undefined') {
      dockObserver = new ResizeObserver(syncDockHeight);
      dockObserver.observe(dock);
    }
    syncDockHeight();
  }

  function syncPillsFromVdo() {
    var micBtn = document.querySelector('#mutebutton, #mutetoggle');
    var micPill = document.getElementById('lv-mic-pill');
    if (micBtn && micPill) {
      var micMuted =
        micBtn.classList.contains('red') ||
        micBtn.classList.contains('muted') ||
        micBtn.getAttribute('aria-pressed') === 'true';
      micPill.textContent = micMuted ? 'Micr\u00f3fono silenciado' : 'Micr\u00f3fono encendido';
      micPill.classList.toggle('lv-off', micMuted);
    }

    var camBtn = document.querySelector('#mutevideobutton, #videomute');
    var camPill = document.getElementById('lv-cam-pill');
    if (camBtn && camPill) {
      var camMuted =
        camBtn.classList.contains('red') ||
        camBtn.classList.contains('muted') ||
        camBtn.getAttribute('aria-pressed') === 'true';
      var isHidden = camHiddenByUser || camMuted;
      camPill.textContent = isHidden ? 'Activar c\u00e1mara' : 'Ocultar c\u00e1mara';
      camPill.classList.toggle('lv-cam-hidden', isHidden);
      var veil = document.getElementById('lv-cam-privacy-veil');
      if (veil) veil.classList.toggle('lv-hidden', !isHidden);
    }
  }

  function renderChatReceipt(msgText, statusText, mode) {
    var row = document.getElementById('lv-chat-receipt');
    var tEl = document.getElementById('lv-chat-receipt-text');
    var sEl = document.getElementById('lv-chat-receipt-status');
    if (!row || !tEl || !sEl) return;
    if (!msgText && !statusText) {
      row.classList.add('lv-hidden');
      syncDockHeight();
      return;
    }
    row.classList.remove('lv-hidden');
    tEl.textContent = msgText || '';
    sEl.textContent = statusText || '';
    sEl.className =
      'lv-chat-receipt-status' +
      (mode === 'acked' ? ' lv-acked' : mode === 'err' ? ' lv-err' : '');
    syncDockHeight();
  }

  function renderStudioReply(text) {
    var box = document.getElementById('lv-studio-reply');
    var tEl = document.getElementById('lv-studio-reply-text');
    if (!box || !tEl) return;
    if (!text) {
      box.classList.add('lv-hidden');
      syncDockHeight();
      return;
    }
    tEl.textContent = text;
    box.classList.remove('lv-hidden');
    syncDockHeight();
  }

  function attachMessagesListener() {
    if (chatBridge.unsubMessages || !chatBridge.db || !chatBridge.fsMod || !chatBridge.sessionExists) {
      return;
    }
    var fs = chatBridge.fsMod;
    var q = fs.query(
      fs.collection(chatBridge.db, 'calls', chatBridge.streamId, 'messages'),
      fs.orderBy('createdAt', 'desc'),
      fs.limit(25)
    );
    chatBridge.unsubMessages = fs.onSnapshot(
      q,
      function (snap) {
        var latestGuest = null;
        var latestStudio = null;
        for (var i = 0; i < snap.docs.length; i++) {
          var d = snap.docs[i];
          var data = d.data() || {};
          if (!latestGuest && data.sender === 'guest') {
            latestGuest = {
              id: d.id,
              text: typeof data.text === 'string' ? data.text : '',
              ackByStudio: Boolean(data.ackByStudio),
            };
          }
          if (!latestStudio && data.sender === 'studio') {
            latestStudio = {
              id: d.id,
              text: typeof data.text === 'string' ? data.text : '',
            };
          }
          if (latestGuest && latestStudio) break;
        }
        if (latestStudio && latestStudio.text) {
          renderStudioReply(latestStudio.text);
        }
        if (latestGuest && (chatBridge.lastSentId === latestGuest.id || !chatBridge.lastSentId)) {
          chatBridge.lastSentId = latestGuest.id;
          chatBridge.lastSentText = latestGuest.text;
          if (latestGuest.ackByStudio) {
            renderChatReceipt(latestGuest.text, 'El estudio lo recibi\u00f3', 'acked');
          } else {
            renderChatReceipt(latestGuest.text, 'Enviado \u00b7 esperando...', 'pending');
          }
        }
      },
      function () {
        chatBridge.unsubMessages = null;
      }
    );
  }

  function initChatBridge() {
    if (chatBridge.loading || chatBridge.ready) return;
    var streamId = getParam('push');
    if (!STREAM_ID_RE.test(streamId)) return;
    chatBridge.streamId = streamId;
    chatBridge.guestName = sanitizeLabel(getParam('label'));
    chatBridge.loading = true;

    Promise.all([
      import('https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js'),
    ])
      .then(function (mods) {
        var appMod = mods[0];
        var fsMod = mods[1];
        var app = appMod.getApps && appMod.getApps().length > 0
          ? appMod.getApps()[0]
          : appMod.initializeApp(FIREBASE_CONFIG);
        var db = fsMod.getFirestore(app, FIRESTORE_DB_ID);
        chatBridge.db = db;
        chatBridge.fsMod = fsMod;
        chatBridge.ready = true;
        chatBridge.loading = false;

        var callDocRef = fsMod.doc(db, 'calls', streamId);
        chatBridge.unsubSession = fsMod.onSnapshot(
          callDocRef,
          function (docSnap) {
            if (docSnap.exists()) {
              var data = docSnap.data() || {};
              chatBridge.sessionExists = true;
              if (typeof data.tally === 'string') {
                setTallyState(data.tally);
              }
              attachMessagesListener();
            } else {
              chatBridge.sessionExists = false;
            }
          },
          function () {
            chatBridge.sessionExists = false;
          }
        );
      })
      .catch(function () {
        chatBridge.loading = false;
      });
  }

  function sendGuestChatMessage() {
    var input = document.getElementById('lv-chat-input');
    var btn = document.getElementById('lv-chat-send');
    if (!input || !btn || chatBridge.sending) return;
    var raw = (input.value || '').replace(/\r\n/g, '\n').trim().slice(0, 500);
    if (!raw) return;

    if (!chatBridge.ready || !chatBridge.db || !chatBridge.fsMod) {
      initChatBridge();
      renderChatReceipt(raw, 'Conectando con el estudio...', 'pending');
      return;
    }

    if (!chatBridge.sessionExists) {
      renderChatReceipt(raw, 'El estudio a\u00fan no est\u00e1 conectado', 'err');
      return;
    }

    var fs = chatBridge.fsMod;
    chatBridge.sending = true;
    btn.disabled = true;
    renderChatReceipt(raw, 'Enviando...', 'pending');

    fs.addDoc(fs.collection(chatBridge.db, 'calls', chatBridge.streamId, 'messages'), {
      sender: 'guest',
      text: raw,
      guestName: chatBridge.guestName || 'Invitado',
      ackByStudio: false,
      createdAt: fs.serverTimestamp(),
    })
      .then(function (docRef) {
        chatBridge.lastSentId = docRef.id;
        chatBridge.lastSentText = raw;
        chatBridge.sending = false;
        btn.disabled = false;
        input.value = '';
        renderChatReceipt(raw, 'Enviado \u00b7 esperando...', 'pending');
        attachMessagesListener();
      })
      .catch(function () {
        chatBridge.sending = false;
        btn.disabled = false;
        renderChatReceipt(raw, 'No se pudo enviar. Intente de nuevo.', 'err');
      });
  }

  function enterInCallStage() {
    if (currentStage === 'incall') return;
    currentStage = 'incall';
    document.body.classList.remove('lv-stage-precall');
    document.body.classList.add('lv-in-call');

    var guide = document.getElementById('lv-precall-guide');
    if (guide && guide.parentNode) guide.parentNode.removeChild(guide);

    var dock = document.getElementById('lv-incall-dock');
    if (dock) dock.classList.remove('lv-compact');

    setTallyState('waiting');
    initChatBridge();
    syncDockHeight();
    setTimeout(syncDockHeight, 120);
    setTimeout(syncPillsFromVdo, 400);
    setInterval(syncPillsFromVdo, 1500);
  }

  function watchForCallStart() {
    document.addEventListener(
      'click',
      function (ev) {
        if (currentStage !== 'precall') return;
        var target = ev.target;
        while (target && target !== document.body) {
          var id = (target.id || '').toLowerCase();
          var text = (target.textContent || '').trim().toUpperCase();
          if (
            id === 'gowebcam' ||
            id === 'gobutton' ||
            id === 'startbutton' ||
            id === 'start-button' ||
            (target.tagName === 'BUTTON' &&
              (text === 'START' || text === 'COMENZAR' || text === 'INICIAR'))
          ) {
            if (!target.disabled) {
              setTimeout(enterInCallStage, 350);
            }
            return;
          }
          target = target.parentElement;
        }
      },
      true
    );

    var obs = new MutationObserver(function () {
      if (currentStage === 'precall') {
        translateSetupLabels();
        maybeHidePrecallGuide();
      }
      if (currentStage !== 'precall') {
        obs.disconnect();
        return;
      }
      var ctrl = document.getElementById('controlButtons') || document.getElementById('controls');
      if (ctrl && ctrl.offsetParent !== null && ctrl.children && ctrl.children.length > 0) {
        enterInCallStage();
        obs.disconnect();
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
  }

  function buildPrecallGuide() {
    if (document.getElementById('lv-precall-guide')) return;
    var guide = el('section', 'notranslate');
    guide.id = 'lv-precall-guide';
    guide.setAttribute('translate', 'no');

    var brand = el('div', 'lv-guide-brand');
    var badge = el('span', 'lv-brand-badge', '\u25b6');
    badge.setAttribute('aria-hidden', 'true');
    brand.appendChild(badge);
    brand.appendChild(el('span', '', LLAMADA_BRAND));
    guide.appendChild(brand);

    guide.appendChild(el('h2', 'lv-guide-title', 'Revise su c\u00e1mara y su micr\u00f3fono'));

    var sub = el('p', 'lv-guide-sub');
    sub.appendChild(
      document.createTextNode(
        'Elija la c\u00e1mara y el micr\u00f3fono aqu\u00ed abajo, revise que la imagen y el nivel del sonido est\u00e9n bien y toque '
      )
    );
    sub.appendChild(el('strong', '', 'Comenzar'));
    sub.appendChild(document.createTextNode('.'));
    guide.appendChild(sub);

    var box = el('div', 'lv-guide-box');
    box.appendChild(el('p', 'lv-guide-box-title', 'C\u00e1mara y micr\u00f3fono'));
    var ul = el('ul');
    ul.appendChild(
      el(
        'li',
        '',
        'Si el navegador le pide permiso para usar la c\u00e1mara y el micr\u00f3fono, toque Permitir.'
      )
    );
    ul.appendChild(
      el(
        'li',
        '',
        'Su imagen y su sonido solo van al estudio despu\u00e9s de que toque Comenzar.'
      )
    );
    ul.appendChild(
      el(
        'li',
        '',
        '\u00bfLo bloque\u00f3 sin querer? Toque el \u00edcono de ajustes junto a la direcci\u00f3n, permita la c\u00e1mara y el micr\u00f3fono y recargue la p\u00e1gina.'
      )
    );
    box.appendChild(ul);
    guide.appendChild(box);

    var container = document.getElementById('container-3');
    if (container && container.parentNode) {
      container.parentNode.insertBefore(guide, container);
    } else {
      document.body.insertBefore(guide, document.body.firstChild);
    }
  }

  function isCameraPermissionMessage(raw) {
    if (!raw) return false;
    var s = String(raw).toLowerCase();
    return (
      s.indexOf('permission access to the camera') !== -1 ||
      s.indexOf('enable-camera-microphone-permissions') !== -1 ||
      s.indexOf('mic/camera permissions') !== -1 ||
      s.indexOf('camera or microphone was denied') !== -1 ||
      s.indexOf('permiso denegado') !== -1 ||
      s.indexOf('acceso a la c\u00e1mara o al micr\u00f3fono') !== -1 ||
      s.indexOf('notallowederror') !== -1
    );
  }

  function removeVdoAlertModal() {
    try {
      var alerts = document.querySelectorAll('#alertModal, .alertModal');
      for (var i = 0; i < alerts.length; i++) {
        if (alerts[i].parentNode) alerts[i].parentNode.removeChild(alerts[i]);
      }
      var backs = document.querySelectorAll('#modalBackdrop, .modalBackdrop');
      for (var j = 0; j < backs.length; j++) {
        if (backs[j].parentNode) backs[j].parentNode.removeChild(backs[j]);
      }
    } catch (e) {}
  }

  function closePermissionModal() {
    var m = document.getElementById('lv-perm-modal');
    if (m && m.parentNode) m.parentNode.removeChild(m);
  }

  function showPermissionModal() {
    pendingPermError = false;
    removeVdoAlertModal();
    if (document.getElementById('lv-perm-modal')) return;

    var startBtn = document.getElementById('gowebcam');
    if (startBtn && !startBtn.disabled) return;

    var backdrop = el('div', 'notranslate');
    backdrop.id = 'lv-perm-modal';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('translate', 'no');

    var card = el('div', 'lv-perm-card');
    var brand = el('div', 'lv-perm-brand');
    var badge = el('span', 'lv-brand-badge', '\u25b6');
    badge.setAttribute('aria-hidden', 'true');
    brand.appendChild(badge);
    brand.appendChild(el('span', '', LLAMADA_BRAND));
    card.appendChild(brand);

    card.appendChild(el('h2', 'lv-perm-title', 'Permita su c\u00e1mara y micr\u00f3fono'));
    card.appendChild(
      el(
        'p',
        'lv-perm-desc',
        'Para entrar en la llamada, el navegador necesita acceso a la c\u00e1mara y al micr\u00f3fono.'
      )
    );

    var tips = el('div', 'lv-perm-tips');
    var ul = el('ul');
    ul.appendChild(
      el(
        'li',
        '',
        'Si los bloque\u00f3 antes, toque el \u00edcono de ajustes junto a la direcci\u00f3n y active C\u00e1mara y Micr\u00f3fono en Permitir.'
      )
    );
    ul.appendChild(
      el(
        'li',
        '',
        'Si otra pesta\u00f1a o app est\u00e1 usando la c\u00e1mara, ci\u00e9rrela y vuelva a intentar.'
      )
    );
    ul.appendChild(
      el(
        'li',
        '',
        'Cuando el navegador pregunte, elija Permitir mientras se visita el sitio.'
      )
    );
    tips.appendChild(ul);
    card.appendChild(tips);

    var status = el('p', 'lv-perm-status', '');
    card.appendChild(status);

    var actions = el('div', 'lv-perm-actions');
    var retryBtn = el('button', 'lv-perm-retry', 'Permitir / Reintentar c\u00e1mara');
    retryBtn.type = 'button';
    retryBtn.addEventListener('click', function () {
      retryBtn.disabled = true;
      status.textContent = 'Solicitando acceso a c\u00e1mara y micr\u00f3fono...';
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        retryBtn.disabled = false;
        status.textContent = 'Su navegador no permite acceso a la c\u00e1mara desde aqu\u00ed.';
        return;
      }
      navigator.mediaDevices
        .getUserMedia({ video: true, audio: true })
        .then(function (stream) {
          try {
            var tracks = stream.getTracks();
            for (var i = 0; i < tracks.length; i++) tracks[i].stop();
          } catch (e) {}
          closePermissionModal();
          var permBtn = document.getElementById('getPermissions');
          if (permBtn && permBtn.offsetParent !== null) {
            permBtn.click();
          } else {
            window.location.reload();
          }
        })
        .catch(function (err) {
          retryBtn.disabled = false;
          var name = err && err.name ? String(err.name) : '';
          if (name === 'NotReadableError' || name === 'TrackStartError') {
            status.textContent = 'La c\u00e1mara est\u00e1 en uso por otra pesta\u00f1a o app. Ci\u00e9rrela y toque reintentar.';
          } else {
            status.textContent = 'El navegador sigue bloqueando el acceso. Act\u00edvelo en los ajustes junto a la direcci\u00f3n y pulse reintentar.';
          }
        });
    });
    actions.appendChild(retryBtn);

    var closeBtn = el('button', 'lv-perm-close', 'Cerrar');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', closePermissionModal);
    actions.appendChild(closeBtn);

    card.appendChild(actions);
    backdrop.appendChild(card);
    backdrop.addEventListener('click', function (ev) {
      if (ev.target === backdrop) closePermissionModal();
    });
    document.body.appendChild(backdrop);
  }

  function handleCameraPermissionDenied() {
    removeVdoAlertModal();
    if (currentStage === 'welcome') {
      pendingPermError = true;
      return;
    }
    showPermissionModal();
  }

  function hookWarnUser() {
    if (warnHookInstalled) return;
    if (typeof window.warnUser !== 'function') return;
    warnHookInstalled = true;
    var originalWarnUser = window.warnUser;
    window.warnUser = function (message, timeout, sanitize, modalID) {
      if (isCameraPermissionMessage(message)) {
        handleCameraPermissionDenied();
        return;
      }
      return originalWarnUser.apply(this, arguments);
    };
  }

  function watchForVdoModals() {
    var check = function () {
      var msgs = document.querySelectorAll('#alertModalMessage, .alertModalMessage, .alertModalInner');
      for (var i = 0; i < msgs.length; i++) {
        if (isCameraPermissionMessage(msgs[i].textContent || msgs[i].innerHTML || '')) {
          handleCameraPermissionDenied();
          return;
        }
      }
    };
    var modalObs = new MutationObserver(function () {
      hookWarnUser();
      check();
    });
    modalObs.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(check, 200);
    setTimeout(check, 1000);
  }

  function maybeHidePrecallGuide() {
    var guide = document.getElementById('lv-precall-guide');
    var startBtn = document.getElementById('gowebcam');
    if (startBtn && !startBtn.disabled) {
      if (guide) guide.style.setProperty('display', 'none', 'important');
      closePermissionModal();
    }
  }

  function enterPrecallStage() {
    currentStage = 'precall';
    injectStyles();
    hookWarnUser();
    document.body.classList.add('lv-stage-precall');
    document.body.classList.remove('lv-in-call');
    document.body.classList.remove('whitetheme');

    updateFixedTopBar('Elija c\u00e1mara y micr\u00f3fono', false);
    buildPrecallGuide();
    buildDock();
    translateSetupLabels();
    maybeHidePrecallGuide();
    if (pendingPermError) {
      setTimeout(function () {
        var startBtn = document.getElementById('gowebcam');
        if (!startBtn || startBtn.disabled) {
          showPermissionModal();
        }
      }, 200);
    }
    setTimeout(translateSetupLabels, 300);
    setTimeout(maybeHidePrecallGuide, 400);
    setTimeout(translateSetupLabels, 1000);
    watchForCallStart();

    window.addEventListener('beforeunload', function (e) {
      if (currentStage === 'incall') {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  function buildWelcomeOverlay() {
    if (document.getElementById('lv-welcome-overlay')) return;
    injectStyles();

    var guestName = sanitizeLabel(getParam('label'));
    var overlay = el('div', 'notranslate');
    overlay.id = 'lv-welcome-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('translate', 'no');
    overlay.setAttribute('aria-label', LLAMADA_BRAND);

    overlay.appendChild(buildTopBar('Listo para entrar', false));

    var card = el('main', 'lv-card');
    card.appendChild(el('p', 'lv-eyebrow', 'Invitaci\u00f3n al estudio'));
    card.appendChild(
      el(
        'h1',
        'lv-title',
        'Hola, ' + guestName + '. Recibi\u00f3 una invitaci\u00f3n para entrar en vivo'
      )
    );

    var steps = [
      {
        num: '1',
        title: 'Permita la c\u00e1mara y el micr\u00f3fono',
        desc: 'El navegador lo va a preguntar. Sin eso el estudio no lo ve ni lo oye.',
      },
      {
        num: '2',
        title: 'Use auriculares',
        desc: 'Evita que el sonido del estudio vuelva por su micr\u00f3fono (eco).',
      },
      {
        num: '3',
        title: 'Elija c\u00e1mara y micr\u00f3fono y toque iniciar',
        desc: 'Luego el estudio lo recibe y el retorno del programa aparece aqu\u00ed.',
      },
    ];

    var ol = el('ol', 'lv-steps');
    steps.forEach(function (item) {
      var li = el('li', 'lv-step');
      li.appendChild(el('span', 'lv-step-num', item.num));
      var body = el('div');
      body.appendChild(el('p', 'lv-step-title', item.title));
      body.appendChild(el('p', 'lv-step-desc', item.desc));
      li.appendChild(body);
      ol.appendChild(li);
    });
    card.appendChild(ol);

    card.appendChild(
      el(
        'div',
        'lv-notice',
        'El estudio puede encender y apagar su c\u00e1mara y su micr\u00f3fono durante la llamada. Cuando eso pase, lo ver\u00e1 aqu\u00ed en el momento, y los botones del video siguen con usted.'
      )
    );

    var enterBtn = el('button', 'lv-cta', 'Entrar en ' + LLAMADA_BRAND);
    enterBtn.type = 'button';
    enterBtn.addEventListener('click', function () {
      overlay.style.setProperty('display', 'none', 'important');
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      enterPrecallStage();
    });
    card.appendChild(enterBtn);

    card.appendChild(
      el(
        'p',
        'lv-hint',
        'Funciona en Chrome, Edge, Firefox y Safari recientes, en computadora o celular. Mantenga esta p\u00e1gina abierta durante la llamada.'
      )
    );

    overlay.appendChild(card);
    overlay.appendChild(buildFooter());
    document.body.appendChild(overlay);
  }

  window.addEventListener('message', function (ev) {
    if (!ev || !ev.data || typeof ev.data !== 'object') return;
    if (ev.data.type === 'llamada-tally' && typeof ev.data.state === 'string') {
      if (currentStage !== 'incall') enterInCallStage();
      setTallyState(ev.data.state);
    }
    if (ev.data.type === 'llamada-device-state') {
      var camPill = document.getElementById('lv-cam-pill');
      var micPill = document.getElementById('lv-mic-pill');
      if (camPill && typeof ev.data.camOn === 'boolean') {
        camPill.textContent = ev.data.camOn ? 'C\u00e1mara encendida' : 'C\u00e1mara apagada';
        camPill.classList.toggle('lv-off', !ev.data.camOn);
      }
      if (micPill && typeof ev.data.micOn === 'boolean') {
        micPill.textContent = ev.data.micOn ? 'Micr\u00f3fono encendido' : 'Micr\u00f3fono silenciado';
        micPill.classList.toggle('lv-off', !ev.data.micOn);
      }
    }
  });

  function init() {
    if (!isGuestPushMode()) return;
    document.documentElement.classList.add('lv-guest-mode');
    if (document.body) document.body.classList.remove('whitetheme');
    preventAutoTranslate();
    injectStyles();
    hookWarnUser();
    watchForVdoModals();
    document.title = LLAMADA_BRAND;
    buildWelcomeOverlay();
    window.addEventListener('load', function () {
      injectStyles();
      hookWarnUser();
      if (currentStage === 'precall') translateSetupLabels();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
