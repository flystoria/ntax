(function () {
  'use strict';

  // Inject dynamic styles
  const headerStyle = document.createElement('style');
  headerStyle.textContent = `
    @media (min-width: 1280px) {
      header input[placeholder*="Search"] { width: 18rem !important; }
    }
    header span[class*="top-1\\/2"][class*="left-4"] {
      top: 0 !important;
      bottom: 0 !important;
      transform: none !important;
      display: flex !important;
      align-items: center !important;
    }
    header button[class*="bg-gray-50"][class*="rounded-lg"],
    header .header-cmd-k {
      display: none !important;
    }
    header input[placeholder*="Search"] {
      padding-right: 1rem !important;
    }
    #dashboardProfileName,
    header button > svg.xl\\:inline-block {
      display: none !important;
    }
    /* Notification dropdown display handling */
    header [x-show="dropdownOpen"][style*="display: none"],
    header [x-show="dropdownOpen"][style*="display:none"],
    header [x-show="dropdownOpen"][data-closed="true"],
    header [x-show="dropdownOpen"].hidden {
      display: none !important;
    }
    @media (max-width: 640px) {
      header [x-show="dropdownOpen"] {
        position: fixed !important;
        top: 64px !important;
        left: 12px !important;
        right: 12px !important;
        width: auto !important;
        max-width: calc(100vw - 24px) !important;
        max-height: calc(100vh - 84px) !important;
        margin: 0 !important;
        z-index: 999999 !important;
        box-shadow: 0 20px 45px -10px rgba(0, 0, 0, 0.35) !important;
        border-radius: 20px !important;
        overflow: hidden !important;
        flex-direction: column !important;
      }
      header [x-show="dropdownOpen"]:not([style*="display: none"]):not([style*="display:none"]):not([data-closed="true"]):not(.hidden) {
        display: flex !important;
      }
    }
    @media (min-width: 641px) {
      header [x-show="dropdownOpen"] {
        position: absolute !important;
        right: 0 !important;
        width: 390px !important;
        max-width: 90vw !important;
        max-height: 560px !important;
        z-index: 999999 !important;
        border-radius: 20px !important;
        overflow: hidden !important;
        flex-direction: column !important;
      }
      header [x-show="dropdownOpen"]:not([style*="display: none"]):not([style*="display:none"]):not([data-closed="true"]):not(.hidden) {
        display: flex !important;
      }
    }
  `;
  document.head.appendChild(headerStyle);

  // Global Unified Theme API
  window.ntaxApplyTheme = function () {
    let isDark = false;
    try {
      const stored = localStorage.getItem('darkMode');
      if (stored !== null) {
        isDark = JSON.parse(stored) === true;
      }
    } catch (_e) {
      isDark = false;
    }

    if (isDark) {
      document.documentElement.classList.add('dark');
      if (document.body) document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      if (document.body) document.body.classList.remove('dark');
    }
    return isDark;
  };

  window.ntaxToggleTheme = function () {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    const nextDark = !isCurrentlyDark;

    if (nextDark) {
      document.documentElement.classList.add('dark');
      if (document.body) document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      if (document.body) document.body.classList.remove('dark');
    }

    try {
      localStorage.setItem('darkMode', JSON.stringify(nextDark));
    } catch (_e) {}

    window.dispatchEvent(new CustomEvent('ntax-theme-changed', { detail: { isDark: nextDark } }));
    return nextDark;
  };

  // Load ntax-db.js if not already present
  if (!window.NtaxDB && !document.querySelector('script[src*="ntax-db.js"]')) {
    const dbScript = document.createElement('script');
    dbScript.src = 'assets/ntax-db.js';
    document.head.appendChild(dbScript);
  }

  function readUser() {
    try {
      const params = new URLSearchParams(window.location.search);
      let session = {};
      try {
        session = JSON.parse(localStorage.getItem('ntax_session') || 'null') || {};
      } catch (_) {}

      // Fallback: Check Supabase session token in localStorage
      if (!session.email) {
        try {
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) {
              const parsed = JSON.parse(localStorage.getItem(k) || 'null');
              const sbUser = parsed?.user;
              if (sbUser && sbUser.email) {
                session.email = sbUser.email;
                session.name = sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || sbUser.email.split('@')[0];
                break;
              }
            }
          }
        } catch (_) {}
      }

      const taxProfile = JSON.parse(localStorage.getItem('ntax_user_tax_profile') || 'null') || {};
      const fallback = JSON.parse(sessionStorage.getItem('ntaxUser') || 'null') || {};
      const dbProfile = window.NtaxDB ? window.NtaxDB.getProfile() : null;

      // Filter out test fallbacks
      const cleanFallbackName = (fallback.fullName && !fallback.fullName.includes('Adeola')) ? fallback.fullName : '';
      const cleanFallbackEmail = (fallback.email && !fallback.email.includes('example.com')) ? fallback.email : '';

      const fullName = (params.get('fullName') && !params.get('fullName').includes('Adeola') ? params.get('fullName') : null)
        || (session.name && !session.name.includes('Adeola') ? session.name : null)
        || (taxProfile.legalName && !taxProfile.legalName.includes('Adeola') ? taxProfile.legalName : null)
        || (cleanFallbackName || null)
        || (dbProfile?.name && !dbProfile.name.includes('Apex Tech') && !dbProfile.name.includes('Adeola') ? dbProfile.name : null)
        || (session.email ? session.email.split('@')[0] : '')
        || 'Israel';

      const firstName = (params.get('name') && params.get('name') !== 'Adeola' ? params.get('name') : null)
        || (session.name && !session.name.includes('Adeola') ? session.name.trim().split(/\s+/)[0] : null)
        || (taxProfile.legalName && !taxProfile.legalName.includes('Adeola') ? taxProfile.legalName.trim().split(/\s+/)[0] : null)
        || (fullName ? fullName.trim().split(/\s+/)[0] : 'Israel');

      const email = (params.get('email') && !params.get('email').includes('example.com') ? params.get('email') : null)
        || session.email
        || taxProfile.email
        || cleanFallbackEmail
        || (dbProfile?.email && !dbProfile.email.includes('demo@') && !dbProfile.email.includes('example.com') ? dbProfile.email : '')
        || (session.email || taxProfile.email || 'user@ntax.ng');

      // Keep sessionStorage synced with clean credentials
      try {
        sessionStorage.setItem('ntaxUser', JSON.stringify({ firstName, fullName, email }));
      } catch (_) {}

      return { firstName, fullName, email };
    } catch (_error) {
      return { firstName: session?.name ? session.name.split(' ')[0] : 'User', fullName: session?.name || 'User', email: session?.email || 'user@ntax.ng' };
    }
  }

  window.ntaxReadUser = readUser;

  function syncUserAvatar() {
    try {
      let avatar = localStorage.getItem('ntax_profile_avatar_v1') || localStorage.getItem('ntax_profile_avatar');
      if (!avatar) {
        const user = readUser();
        if (user && user.email) {
          const uKey = 'ntax_avatar_' + user.email.toLowerCase().trim();
          avatar = localStorage.getItem(uKey);
          if (!avatar) {
            try {
              const regUsers = JSON.parse(localStorage.getItem('ntax_registered_users') || '{}');
              const reg = regUsers[user.email.toLowerCase().trim()];
              if (reg && reg.avatar) avatar = reg.avatar;
            } catch (_) {}
          }
          if (avatar) {
            localStorage.setItem('ntax_profile_avatar_v1', avatar);
            localStorage.setItem('ntax_profile_avatar', avatar);
          }
        }
      }
      if (avatar) {
        document.querySelectorAll('header span.overflow-hidden.rounded-full img, header img[alt="User"], header .rounded-full img, #dashboardProfileAvatar, .header-user-avatar').forEach(function (img) {
          img.src = avatar;
        });
      }
    } catch (_) {}
  }

  function hydrateUser(header) {
    const user = readUser();
    const profileName = (header ? header.querySelector('#dashboardProfileName') : null) || document.getElementById('dashboardProfileName');
    const profileFullName = (header ? header.querySelector('#dashboardProfileFullName') : null) || document.getElementById('dashboardProfileFullName');
    const profileEmail = (header ? header.querySelector('#dashboardProfileEmail') : null) || document.getElementById('dashboardProfileEmail');
    const greeting = document.getElementById('dashboardGreetingName');

    if (profileName && user.firstName) profileName.textContent = user.firstName;
    if (profileFullName && user.fullName) profileFullName.textContent = user.fullName;
    if (profileEmail && user.email) profileEmail.textContent = user.email;
    if (greeting && user.firstName) greeting.textContent = user.firstName;

    document.querySelectorAll('.header-user-name').forEach(el => el.textContent = user.firstName);
    syncUserAvatar();
  }

  // Browser notification + standards-based remote Push API registration.
  // showNotification() alone only works while this browser has the app open;
  // the subscription is what lets the backend reach a phone later.
  window.NtaxEnablePhoneAlerts = async function () {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') return false;
    // The Django API is deployed separately from the static frontend. Override
    // this at deploy time with window.NTAX_PUSH_API_URL if the backend domain changes.
    const apiBase = window.NTAX_PUSH_API_URL || 'https://backend-flys-projects-bbfe076a.vercel.app/api';
    const accessToken = window.NtaxBackendAccessToken || localStorage.getItem('ntax_backend_access_token') || '';
    if (!accessToken) return false;
    try {
      const keyResponse = await fetch(apiBase + '/push/vapid-public-key/');
      if (!keyResponse.ok) return false;
      const keyData = await keyResponse.json();
      if (!keyData.publicKey) return false;
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: window.NtaxUrlBase64ToUint8Array(keyData.publicKey) });
      const response = await fetch(apiBase + '/push/subscription/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
        body: JSON.stringify(subscription.toJSON())
      });
      if (!response.ok) return false;
      window.NtaxPushSubscribed = true;
      return true;
    } catch (error) {
      console.warn('NTAX remote push registration unavailable:', error);
      return false;
    }
  };

  window.NtaxUrlBase64ToUint8Array = function (value) {
    const padding = '='.repeat((4 - value.length % 4) % 4);
    const raw = atob((value + padding).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(Array.from(raw).map(char => char.charCodeAt(0)));
  };

  window.NtaxSendPhoneNotification = async function (title, body, url) {
    if (!('Notification' in window)) {
      if (window.NtaxDB?.showToast) window.NtaxDB.showToast(title, body);
      return false;
    }

    if (Notification.permission !== 'granted') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        if (window.NtaxDB?.showToast) window.NtaxDB.showToast(title, body);
        return false;
      }
    }

    try {
      // This is intentionally best-effort: a local notification remains useful
      // even when the backend has not yet been configured with VAPID keys.
      if (window.NtaxPushSubscribed !== true) window.NtaxEnablePhoneAlerts().catch(() => {});
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready.catch(() => null);
        if (reg && reg.showNotification) {
          await reg.showNotification(title, {
            body: body,
            icon: '/assets/ntax-logo.png',
            badge: '/assets/ntax-logo.png',
            tag: 'ntax-' + Date.now(),
            vibrate: [200, 100, 200],
            renotify: true,
            data: { url: url || '/dashboard.html' }
          });
          return true;
        }
      }
      new Notification(title, {
        body: body,
        icon: '/assets/ntax-logo.png'
      });
      return true;
    } catch (e) {
      console.warn('Phone notification error:', e);
      if (window.NtaxDB?.showToast) window.NtaxDB.showToast(title, body);
      return false;
    }
  };

  function hydrateNotifications(header) {
    const headerEl = header || document.querySelector('header');
    if (!headerEl) return;
    const notifWrapper = headerEl.querySelector('div[x-data*="dropdownOpen"]');
    if (!notifWrapper) return;

    const dropdown = notifWrapper.querySelector('div[x-show="dropdownOpen"]');
    if (!dropdown) return;

    function closeDropdown() {
      dropdown.style.setProperty('display', 'none', 'important');
      dropdown.setAttribute('data-closed', 'true');
      if (window.Alpine && window.Alpine.$data) {
        try { window.Alpine.$data(notifWrapper).dropdownOpen = false; } catch (_) {}
      }
      if (notifWrapper._x_dataStack && notifWrapper._x_dataStack[0]) {
        try { notifWrapper._x_dataStack[0].dropdownOpen = false; } catch (_) {}
      }
      if (notifWrapper.__x) {
        try { notifWrapper.__x.$data.dropdownOpen = false; } catch (_) {}
      }
    }

    function openDropdown() {
      dropdown.removeAttribute('data-closed');
      dropdown.style.removeProperty('display');
      dropdown.style.setProperty('display', 'flex', 'important');
      if (window.Alpine && window.Alpine.$data) {
        try { window.Alpine.$data(notifWrapper).dropdownOpen = true; } catch (_) {}
      }
      if (notifWrapper._x_dataStack && notifWrapper._x_dataStack[0]) {
        try { notifWrapper._x_dataStack[0].dropdownOpen = true; } catch (_) {}
      }
      if (notifWrapper.__x) {
        try { notifWrapper.__x.$data.dropdownOpen = true; } catch (_) {}
      }
      render();
    }

    // Must be closed by default on initial page load
    closeDropdown();

    function getList() {
      if (window.NtaxDB?.getNotifications) {
        return window.NtaxDB.getNotifications();
      }
      try {
        const stored = localStorage.getItem('ntax_notifications');
        if (stored) return JSON.parse(stored);
      } catch (_) {}
      return [];
    }

    function render() {
      const list = getList();
      const unreadCount = list.filter(n => n.unread).length;

      // Update bell indicator badge
      const pingDot = notifWrapper.querySelector('span[class*="rounded-full"][class*="bg-orange-400"]');
      if (pingDot) {
        pingDot.style.display = unreadCount > 0 ? '' : 'none';
      }

      const hasPerm = typeof Notification !== 'undefined' && Notification.permission === 'granted';

      dropdown.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-bottom: 1px solid rgba(229, 231, 235, 0.8);" class="dark:border-gray-800">
          <div style="display: flex; align-items: center; gap: 8px;">
            <h5 class="font-bold text-gray-900 dark:text-white" style="font-size: 15px; margin: 0;">Notifications</h5>
            ${unreadCount > 0 ? `<span style="font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 10px; background: rgba(70, 95, 255, 0.12); color: #465fff;">${unreadCount} new</span>` : ''}
          </div>
          <div style="display: flex; align-items: center; gap: 12px;">
            ${unreadCount > 0 ? `<button type="button" id="ntax-mark-all-read" style="background: none; border: none; cursor: pointer; font-size: 12px; font-weight: 600; color: #465fff;">Mark all read</button>` : ''}
            <button type="button" aria-label="Close notifications" class="close-notif-btn text-gray-400 hover:text-gray-600 dark:text-gray-400 dark:hover:text-white" style="background: none; border: none; cursor: pointer; font-size: 20px; line-height: 1; padding: 2px;">×</button>
          </div>
        </div>

        <!-- Phone PWA App Notifications Toggle -->
        <div style="margin: 10px 12px 6px 12px; padding: 10px 12px; border-radius: 12px; background: linear-gradient(135deg, rgba(70,95,255,0.08) 0%, rgba(59,130,246,0.04) 100%); border: 1px solid rgba(70,95,255,0.18); display: flex; align-items: center; justify-content: space-between; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
            <span style="font-size: 16px;">${hasPerm ? '🔔' : '📱'}</span>
            <div style="min-width: 0;">
              <div style="font-size: 12px; font-weight: 700; color: #1e293b;" class="dark:text-white">
                ${hasPerm ? (window.NtaxPushSubscribed ? 'Phone Push Active' : 'Device Alerts Active') : 'Enable Phone App Alerts'}
              </div>
              <div style="font-size: 10.5px; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" class="dark:text-gray-400">
                ${hasPerm ? 'Live tax filing & sync alerts' : 'Get native alerts on your phone'}
              </div>
            </div>
          </div>
          <button type="button" id="ntax-pwa-perm-btn" style="flex-shrink: 0; padding: 5px 10px; border-radius: 8px; font-size: 11px; font-weight: 600; border: none; cursor: pointer; background: #465fff; color: #ffffff; transition: opacity 0.15s;">
            ${hasPerm ? 'Test Alert' : 'Enable Now'}
          </button>
        </div>

        <!-- Notification List -->
        <div style="flex: 1; overflow-y: auto; max-height: 320px; padding: 4px 8px;">
          ${list.length === 0 ? `
            <div style="padding: 32px 16px; text-align: center; color: #9ca3af; font-size: 13px;">
              <div style="font-size: 24px; margin-bottom: 6px;">✨</div>
              All caught up! No notifications.
            </div>
          ` : list.map(item => `
            <div class="ntax-notif-row" data-id="${item.id}" data-url="${item.link || '#'}" style="cursor: pointer; display: flex; align-items: flex-start; gap: 12px; padding: 11px 10px; border-radius: 12px; margin-bottom: 3px; transition: background 0.15s; background: ${item.unread ? 'rgba(70, 95, 255, 0.04)' : 'transparent'}; border-bottom: 1px solid rgba(243, 244, 246, 0.8);">
              <div style="flex-shrink: 0; width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center; background: ${item.iconBg || 'rgba(70, 95, 255, 0.1)'}; color: ${item.iconColor || '#465fff'};">
                ${item.type === 'deadline' ? `<svg style="width: 18px; height: 18px;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>` :
                  item.type === 'bank' ? `<svg style="width: 18px; height: 18px;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"/></svg>` :
                  item.type === 'refund' ? `<svg style="width: 18px; height: 18px;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>` :
                  `<svg style="width: 18px; height: 18px;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`}
              </div>
              <div style="flex: 1; min-width: 0;">
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 2px;">
                  <span style="font-size: 13px; font-weight: ${item.unread ? '700' : '600'}; color: #1e293b;" class="dark:text-white">${item.title}</span>
                  ${item.unread ? `<span style="width: 7px; height: 7px; border-radius: 50%; background: #465fff; flex-shrink: 0; margin-left: 6px;"></span>` : ''}
                </div>
                <p style="font-size: 11.5px; color: #64748b; margin: 0 0 4px 0; line-height: 1.4;" class="dark:text-gray-400">${item.message}</p>
                <div style="display: flex; align-items: center; gap: 8px; font-size: 10.5px; color: #94a3b8;">
                  <span style="padding: 1px 6px; border-radius: 6px; background: rgba(241, 245, 249, 0.8); font-weight: 600; color: #475569;" class="dark:bg-gray-800 dark:text-gray-300">${item.tag || 'Tax'}</span>
                  <span>•</span>
                  <span>${item.time}</span>
                </div>
              </div>
            </div>
          `).join('')}
        </div>

        <!-- Footer -->
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border-top: 1px solid rgba(229, 231, 235, 0.8); background: rgba(249, 250, 251, 0.8);" class="dark:border-gray-800 dark:bg-gray-900/60">
          <button type="button" id="ntax-clear-notifs-btn" style="background: none; border: none; cursor: pointer; font-size: 11px; color: #94a3b8;">Clear all</button>
          <a href="tax-clarity.html" style="font-size: 12px; font-weight: 600; color: #465fff; text-decoration: none;">View Tax Clarity →</a>
        </div>
      `;

      // Wire close button (both .close-notif-btn and aria-label)
      dropdown.querySelectorAll('.close-notif-btn, button[aria-label="Close notifications"]').forEach(btn => {
        btn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          closeDropdown();
        };
      });

      // Wire mark all read
      const markAllBtn = dropdown.querySelector('#ntax-mark-all-read');
      if (markAllBtn) {
        markAllBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (window.NtaxDB?.markAllNotificationsRead) {
            window.NtaxDB.markAllNotificationsRead();
          } else {
            const updated = getList().map(n => ({ ...n, unread: false }));
            localStorage.setItem('ntax_notifications', JSON.stringify(updated));
            render();
          }
        });
      }

      // Wire clear all
      const clearBtn = dropdown.querySelector('#ntax-clear-notifs-btn');
      if (clearBtn) {
        clearBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (confirm('Clear all notifications?')) {
            if (window.NtaxDB?.clearNotifications) {
              window.NtaxDB.clearNotifications();
            } else {
              localStorage.setItem('ntax_notifications', JSON.stringify([]));
              render();
            }
          }
        });
      }

      // Wire PWA Phone Notification Permission Button
      const pwaBtn = dropdown.querySelector('#ntax-pwa-perm-btn');
      if (pwaBtn) {
        pwaBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (hasPerm) {
            await window.NtaxEnablePhoneAlerts();
            // Send test phone notification
            await window.NtaxSendPhoneNotification(
              'NTAX Tax Intelligence 🔔',
              'Phone app alert verified! You will receive live VAT deadlines, Mono syncs & tax refund alerts.',
              '/tax-clarity.html'
            );
          } else {
            // Request permission
            const perm = await Notification.requestPermission();
            if (perm === 'granted') {
              await window.NtaxSendPhoneNotification(
                'NTAX Notifications Enabled! 📱',
                'Your phone is now connected to live NTAX tax compliance alerts.',
                '/dashboard.html'
              );
              render();
            } else {
              if (window.NtaxDB?.showToast) {
                window.NtaxDB.showToast('Permission Needed', 'Enable notifications in browser/phone settings to receive alerts.');
              }
            }
          }
        });
      }

      // Wire clicking individual notification rows
      dropdown.querySelectorAll('.ntax-notif-row').forEach(row => {
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = row.getAttribute('data-id');
          const targetUrl = row.getAttribute('data-url');
          if (window.NtaxDB?.markNotificationRead) {
            window.NtaxDB.markNotificationRead(id);
          } else {
            const updated = getList().map(n => n.id === id ? { ...n, unread: false } : n);
            localStorage.setItem('ntax_notifications', JSON.stringify(updated));
          }
          closeDropdown();
          if (targetUrl && targetUrl !== '#') {
            window.location.href = targetUrl;
          }
        });
      });
    }

    render();
    window.addEventListener('ntax-notifications-changed', render);

    const bellBtn = notifWrapper.querySelector('button[aria-label="Notifications"]') || notifWrapper.querySelector('button');
    if (bellBtn && !bellBtn.__wiredNotifs) {
      bellBtn.__wiredNotifs = true;
      bellBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isCurrentlyClosed = dropdown.getAttribute('data-closed') === 'true' ||
          dropdown.style.display === 'none' ||
          getComputedStyle(dropdown).display === 'none';
        if (isCurrentlyClosed) {
          openDropdown();
        } else {
          closeDropdown();
        }
      });
    }

    if (!notifWrapper.__wiredOutsideClick) {
      notifWrapper.__wiredOutsideClick = true;
      document.addEventListener('click', (e) => {
        if (!notifWrapper.contains(e.target)) {
          closeDropdown();
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeDropdown();
        }
      });
    }
  }

  function hydrateCurrentHeader() {
    const header = document.querySelector('header');
    hydrateUser(header);
    hydrateNotifications(header);
    syncUserAvatar();
  }

  function syncActiveSidebarItem() {
    const currentPage = (window.location.pathname.split('/').pop() || 'dashboard.html').toLowerCase();
    document.querySelectorAll('aside a.menu-item[href]').forEach((link) => {
      const target = (link.getAttribute('href') || '').split('/').pop().split('#')[0].toLowerCase();
      const active = target === currentPage;
      link.classList.toggle('menu-item-active', active);
      link.classList.toggle('menu-item-inactive', !active);
      link.querySelectorAll('svg').forEach((icon) => {
        icon.classList.toggle('menu-item-icon-active', active);
        icon.classList.toggle('menu-item-icon-inactive', !active);
      });
    });
  }

  window.ntaxSignOut = function () {
    try {
      localStorage.removeItem('ntax_session');
      localStorage.removeItem('ntax_session_profile');
      localStorage.removeItem('ntax_onboarded');
      localStorage.removeItem('ntax_user_tax_profile');
      sessionStorage.removeItem('ntaxUser');
      Object.keys(localStorage).forEach(function (key) {
        if (key.startsWith('sb-') || key.includes('supabase') || (key.startsWith('ntax_') && key !== 'ntax_registered_users')) {
          localStorage.removeItem(key);
        }
      });
      sessionStorage.clear();
    } catch (_e) {}

    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'NTAX_SIGNOUT' }, '*');
        window.parent.location.href = '/';
        return;
      }
    } catch (_e) {}

    window.location.href = '/';
  };

  function wireSignOut() {
    document.addEventListener('click', function (event) {
      const button = event.target.closest('button, a');
      if (!button) return;
      const text = (button.textContent || '').trim().toLowerCase();
      if (
        text.includes('sign out') ||
        text.includes('log out') ||
        button.getAttribute('title') === 'Sign out' ||
        button.getAttribute('data-action') === 'signout'
      ) {
        event.preventDefault();
        event.stopPropagation();
        window.ntaxSignOut();
      }
    }, true);
  }

  function init() {
    window.ntaxApplyTheme();
    hydrateCurrentHeader();
    syncActiveSidebarItem();
    wireSignOut();
    syncUserAvatar();
    setTimeout(syncUserAvatar, 300);
    setTimeout(syncUserAvatar, 1200);
    setTimeout(hydrateCurrentHeader, 350);
    setTimeout(hydrateCurrentHeader, 1000);
  }

  window.addEventListener('ntax-avatar-updated', function (e) {
    if (e.detail?.avatar) {
      document.querySelectorAll('header span.overflow-hidden.rounded-full img, header img[alt="User"], header .rounded-full img, #dashboardProfileAvatar, .header-user-avatar').forEach(function (img) {
        img.src = e.detail.avatar;
      });
    } else {
      syncUserAvatar();
    }
  });

  window.addEventListener('storage', function (e) {
    if (e.key === 'ntax_profile_avatar_v1' || e.key === 'ntax_profile_avatar') {
      syncUserAvatar();
    }
  });

  // Apply immediately before DOM render to prevent theme flicker
  window.ntaxApplyTheme();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

