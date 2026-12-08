/* 아직 만들지 않은 화면과 없는 주소. 화면을 만들면 여기서 빼고 routes.js 연결을 바꾼다 */
(function () {
  const { html, ui } = App;
  const MENU_OF = { applications: 'applications', groups: 'groups', companies: 'companies', brands: 'brands', agencies: 'agencies', qr: 'qr', deliveries: 'deliveries', usage: 'usage', billing: 'billing', fees: 'fees', orders: 'orders', sales: 'sales', accounts: 'accounts' };

  Object.entries(MENU_OF).forEach(([screen, menu]) => {
    if (App.screens[screen]) return;
    App.screens[screen] = {
      menu,
      title: (ctx) => (screen === 'storeDetail' ? (App.storeBy(ctx.params.code) || {}).name || '매장 상세' : App.menuLabel(menu)),
      render(ctx) {
        const back = screen === 'storeDetail' ? { href: '#/stores', label: '매장 목록' } : null;
        return html`<div class="page">${ui.pageHead({ back, title: this.title(ctx) })}<div class="panel state-panel">${ui.empty({ icon: 'grid', text: '다음 작업에서 만들 화면이에요. 지금은 매장 목록까지 동작해요', action: ui.button({ label: '매장 목록으로', href: '#/stores' }) })}</div></div>`;
      },
    };
  });

  App.screens.notFound = {
    title: '없는 주소',
    render() {
      return html`<div class="page">${ui.pageHead({ title: '없는 주소' })}<div class="panel state-panel">${ui.empty({ icon: 'search', text: '주소에 맞는 화면이 없어요. 왼쪽 메뉴에서 다시 골라 주세요', action: ui.button({ label: '매장 목록으로', href: '#/stores' }) })}</div></div>`;
    },
  };
})();
