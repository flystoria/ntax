(function () {
  'use strict';

  function notify(message) {
    if (window.NtaxDB && typeof window.NtaxDB.showToast === 'function') {
      window.NtaxDB.showToast('Mono', message, 'error');
    } else {
      window.alert(message);
    }
  }

  window.NtaxOpenMonoConnect = function () {
    var Connect = window.Connect || window.MonoConnect;
    if (typeof Connect !== 'function') {
      notify('Mono is still loading. Please try again.');
      return;
    }

    var widget = new Connect({
      key: window.NTAX_MONO_PUBLIC_KEY || 'test_pk_kdmswxznpmyht19zomtn',
      onSuccess: async function (result) {
        var code = result && result.code;
        if (!code) {
          notify('Mono did not return an authorization code. Please try again.');
          return;
        }

        try {
          var response = await fetch('/api/mono-sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code })
          });
          var data = await response.json().catch(function () { return {}; });
          if (!response.ok) throw new Error(data.error || 'Mono sync failed.');
          if (!Array.isArray(data.transactions) || data.transactions.length === 0) {
            throw new Error(data.warning || 'Mono returned no transactions for this account.');
          }

          var institution = data.account && data.account.institution && data.account.institution.name || 'Connected bank';
          if (window.NtaxDB && typeof window.NtaxDB.connectMono === 'function') {
            window.NtaxDB.connectMono({
              institution: { name: institution },
              accountNumber: data.account && data.account.accountNumber || '',
              transactions: data.transactions
            });
          }

          // Keep one shared source for dashboard, Tax Clarity, and Transactions.
          // This also protects the handoff if an older page has a stale user-scoped store.
          localStorage.setItem('ntax_imported_transactions', JSON.stringify(data.transactions));
          window.dispatchEvent(new CustomEvent('ntax-data-changed', {
            detail: { type: 'mono_sync', count: data.transactions.length }
          }));

          var item = {
            id: 'bank-import',
            name: 'Import with Mono',
            category: 'Financial data',
            description: 'Upload a statement and bring transactions into NTAX for review.',
            action: 'Connect with Mono',
            logo: 'assets/mono-logo.png',
            logoAlt: 'Mono logo',
            connectedAt: 'Just now'
          };
          var connected = [];
          try { connected = JSON.parse(localStorage.getItem('ntax_connected_integrations_v1') || '[]'); } catch (_) {}
          connected = connected.filter(function (app) { return app.id !== 'bank-import'; });
          connected.push(item);
          localStorage.setItem('ntax_connected_integrations_v1', JSON.stringify(connected));
          localStorage.setItem('ntax_connected_bank', institution + ' (Mono Feed)');
          window.location.reload();
        } catch (error) {
          notify(error && error.message || 'Mono could not sync this account.');
        }
      },
      onClose: function () {}
    });

    widget.setup();
    widget.open();
  };
})();
