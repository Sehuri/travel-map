(function () {
  'use strict';

  window.initializeHundredCities = ({ getVisits, getJourneys, openCity, hasPhotos }) => {
    const panel = document.getElementById('hundred-cities');
    const siblings = [...panel.parentElement.children].filter(el => el !== panel);
    const dialog = document.createElement('dialog');
    dialog.className = 'hundred-drawer';
    dialog.setAttribute('aria-labelledby', 'hundred-city-title');
    document.body.append(dialog);

    const el = (tag, text, cls) => {
      const node = document.createElement(tag);
      node.textContent = text;
      if (cls) node.className = cls;
      return node;
    };
    const link = (text, href, cls) => {
      const node = el('a', text, cls);
      node.href = href;
      return node;
    };

    let filter = 'all';
    let cities = [];
    let returnFocus;
    let scrollY = 0;
    let previousOverflow;
    let afterClose;
    let savedVisibility;
    let listScroll = 0;
    let journals;
    let progressRevealed = false;
    let returnCity;

    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    dialog.addEventListener('click', event => {
      const target = event.target.closest('a[href]');
      if (!target || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.replaceState({ ...history.state, hundredReturn: {
        filter, scrollY, city: returnCity, latest: returnFocus === panel.querySelector('.hundred-latest button')
      } }, '');
      afterClose = () => location.assign(target.href);
      dialog.close();
    });
    dialog.addEventListener('close', () => {
      document.body.style.overflow = previousOverflow;
      const next = afterClose;
      afterClose = null;
      if (next) next();
      else {
        window.scrollTo({ top: scrollY, behavior: 'instant' });
        returnFocus?.focus({ preventScroll: true });
      }
    });

    async function addJournalLink(actions, city) {
      if (!window.supabase?.createClient) return;
      try {
        journals ||= import('./journal-service.js').then(async () => {
          await window.JOURNAL_SERVICE.init();
          return window.JOURNAL_SERVICE.records(false);
        });
        const records = await journals;
        if (!dialog.open || !actions.isConnected || !records.some(record => record.place.city_name === city.name)) return;
        const url = new URL('./journals.html', location.href);
        url.searchParams.set('city', city.name);
        actions.append(link('查看城市手记', url));
      } catch {
        journals = null;
      }
    }

    function summary(city, index, button) {
      returnFocus = button;
      returnCity = city.name;
      scrollY = window.scrollY;
      previousOverflow = document.body.style.overflow;
      dialog.replaceChildren();

      const exit = el('button', '关闭', 'hundred-close');
      exit.type = 'button';
      exit.onclick = () => dialog.close();
      const title = el('h2', city.name);
      title.id = 'hundred-city-title';
      const visits = getVisits().filter(visit => visit.name === city.name);
      const details = el('dl', '', 'hundred-city-details');
      details.append(el('dt', '首次到访'), el('dd', city.date), el('dt', '到访次数'), el('dd', `${visits.length} 次`));
      dialog.append(exit, el('p', `第 ${index + 1} 座 · 已点亮`, 'hundred-tag'), title);
      const region = city.region?.includes(city.country) ? city.region :
        [city.country, city.region].filter(Boolean).join(' · ');
      if (region) dialog.append(el('p', region));
      dialog.append(details);

      dialog.append(el('h3', '关联旅程'));
      const related = window.TRAVEL_JOURNEY_ENGINE?.journeysForCity(getJourneys(), city.name) || [];
      if (!related.length) dialog.append(el('p', '暂无关联旅程。'));
      for (const journey of related) {
        dialog.append(link(journey.title, `./journey.html?slug=${encodeURIComponent(journey.slug)}`, 'hundred-journey'));
      }

      const full = el('button', '查看城市完整记录', 'hundred-primary');
      full.type = 'button';
      full.onclick = () => {
        afterClose = () => {
          openCity(city);
          document.querySelector('#city-dialog')?.addEventListener('close', () => {
            window.scrollTo({ top: scrollY, behavior: 'instant' });
            button.focus({ preventScroll: true });
          }, { once: true });
        };
        dialog.close();
      };
      const actions = el('div', '', 'hundred-actions');
      actions.append(full);
      if (hasPhotos(city.name)) actions.append(link('查看城市影像', `?photo-city=${encodeURIComponent(city.name)}#photo-cinema`));
      dialog.append(actions);
      document.body.style.overflow = 'hidden';
      dialog.showModal();
      void addJournalLink(actions, city);
    }

    panel.innerHTML = `<div class="hundred-hero">
      <div class="hundred-progress"><h1>百城计划</h1>
        <p class="hundred-count"><strong></strong> / 100 座城市</p>
        <progress max="100" aria-label="百城进度"></progress>
        <div class="hundred-marks"><span>25 城</span><span>50 城</span><span>75 城</span><span>100 城</span></div>
        <p class="hundred-milestone"></p>
      </div>
      <aside class="hundred-latest" aria-label="最近点亮">
        <p>最近点亮</p><h2></h2><p class="hundred-latest-date"></p>
        <button type="button">查看这座城 →</button>
      </aside>
    </div>
    <div class="hundred-wall">
      <div class="hundred-heading"><div><h2>百城足迹墙</h2><p>按首次到访排序，点一座城市查看记录。</p></div>
        <div class="hundred-filters" role="group" aria-label="足迹状态">
          <button type="button" data-filter="all">全部</button>
          <button type="button" data-filter="visited">已点亮</button>
          <button type="button" data-filter="pending">待点亮</button>
        </div>
      </div>
      <p class="hundred-sync"></p><div class="hundred-grid"></div>
      <a class="hundred-primary" href="./discover.html">去规划下一站 →</a>
    </div>`;

    const codes = new Map([['日本','JP'], ['新加坡','SG'], ['印度尼西亚','ID'], ['瑞士','CH']]);
    // Static SVG artwork only. The country field selects a key, never markup.
    const star = '<path d="M0 -4 0.9 -1.24 3.8 -1.24 1.45 .47 2.35 3.24 0 1.53 -2.35 3.24 -1.45 .47 -3.8 -1.24 -.9 -1.24Z"/>';
    const artwork = {
      JP: '<circle cx="75" cy="50" r="30" fill="#bc002d"/>',
      ID: '<path fill="#f00" d="M0 0h150v50H0z"/>',
      CH: '<path fill="#f00" d="M0 0h32v32H0z"/><path fill="white" d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z"/>',
      SG: '<path fill="#ef3340" d="M0 0h150v50H0z"/><g fill="white"><path d="M32 5.6a20 20 0 1 0 0 38.8A21 21 0 0 1 32 5.6Z"/>' +
        [[36,13],[47.4,21.3],[43,34.7],[29,34.7],[24.6,21.3]].map(([x,y]) => `<g transform="translate(${x} ${y})">${star}</g>`).join('') + '</g>'
    };
    function flag(code) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', code === 'CH' ? '0 0 32 32' : '0 0 150 100');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('class', 'hundred-flag');
      svg.dataset.code = code;
      svg.innerHTML = artwork[code];
      return svg;
    }

    function createPlan() {
      const stops = [
        ['苏黎世','Zürich','沿利马特河逛老城，走到苏黎世湖边。'],
        ['因特拉肯','Interlaken','在图恩湖和布里恩茨湖之间，看远处的雪山。'],
        ['格林德瓦','Grindelwald','从村庄抬头望向艾格峰北壁。'],
        ['劳特布龙嫩','Lauterbrunnen','沿山谷散步，看施陶巴赫瀑布从崖壁落下。'],
        ['卢塞恩','Luzern','走过卡佩尔廊桥，再沿湖岸看看老城。']
      ];
      const plan = el('section', '', 'hundred-plan');
      plan.setAttribute('aria-label', '2027 出行计划');
      plan.innerHTML = `<div class="hundred-plan-head"><h2>2027 · </h2><small>计划前往 ${stops.length} 站</small>
        <button type="button" aria-controls="hundred-route" aria-expanded="true">收起计划</button></div>
        <div id="hundred-route"><div class="hundred-stops"></div>
          <div id="hundred-stop-info" hidden><div aria-live="polite"></div><button type="button">换一站看看 →</button></div>
          <p>实际到访后点亮，按首次到访时间计入百城。</p></div>`;
      plan.querySelector('h2').append(flag('CH'), '瑞士');
      const toggle = plan.querySelector('button');
      const routeBody = plan.querySelector('#hundred-route');
      toggle.onclick = () => {
        routeBody.hidden = !routeBody.hidden;
        toggle.textContent = routeBody.hidden ? '展开计划' : '收起计划';
        toggle.setAttribute('aria-expanded', String(!routeBody.hidden));
      };
      const info = plan.querySelector('#hundred-stop-info');
      let selected = -1;
      function select(index) {
        selected = index;
        buttons.forEach((button, i) => button.setAttribute('aria-expanded', String(i === index)));
        info.hidden = index < 0;
        if (index < 0) return;
        const [name, local, text] = stops[index];
        info.firstElementChild.replaceChildren(el('strong', name + ' · ' + local), el('p', text));
      }
      const buttons = stops.map(([name, local], i) => {
        const button = el('button', '');
        button.type = 'button';
        button.append(el('strong', name), el('small', local));
        button.setAttribute('aria-expanded', 'false');
        button.setAttribute('aria-controls', info.id);
        button.onclick = () => select(selected === i ? -1 : i);
        return button;
      });
      plan.querySelector('.hundred-stops').append(...buttons);
      info.querySelector('button').onclick = () => select((selected + 1) % stops.length);
      return plan;
    }
    panel.querySelector('.hundred-wall').before(createPlan());

    const grid = panel.querySelector('.hundred-grid');
    const filters = [...panel.querySelectorAll('.hundred-filters button')];
    function drawWall() {
      grid.replaceChildren();
      for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
      const slots = Math.max(100, cities.length);
      for (let i = 0; i < slots; i++) {
        const city = cities[i];
        if ((filter === 'visited' && !city) || (filter === 'pending' && city)) continue;
        const tile = el(city ? 'button' : 'div', '', 'hundred-cell');
        const number = String(i + 1).padStart(3, '0');
        const heading = el('small', number);
        const code = codes.get(city?.country?.trim());
        if (code) heading.append(flag(code));
        tile.append(heading, el('span', city?.name || '待点亮'));
        if (city) {
          tile.type = 'button';
          tile.dataset.city = city.name;
          tile.classList.add('is-lit');
          const recent = i === cities.length - 1;
          tile.title = [city.country, city.name].filter(Boolean).join(' · ');
          tile.setAttribute('aria-label', `第 ${number} 座 ${tile.title}${recent ? '，最近点亮' : ''}`);
          if (recent) tile.classList.add('is-latest');
          tile.addEventListener('click', () => summary(city, i, tile));
        }
        grid.append(tile);
      }
      if (!grid.childElementCount) grid.append(el('p', filter === 'pending' ? '全部点亮，百城已达成！' : '还没有到访记录。', 'hundred-empty'));
    }

    for (const button of filters) button.addEventListener('click', () => {
      filter = button.dataset.filter;
      drawWall();
    });

    function render() {
      cities = window.TRAVEL_VISIT_ENGINE.uniqueCities(getVisits())
        .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'zh-CN'));
      const n = cities.length;
      const milestone = [25, 50, 75, 100].find(mark => mark > n);
      panel.querySelector('.hundred-count strong').textContent = n;
      const progress = panel.querySelector('progress');
      progress.value = Math.min(n, 100);
      if (!progressRevealed) {
        progressRevealed = true;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          progress.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }],
            { duration: 360, easing: 'ease-out' });
        }
      }
      panel.querySelector('.hundred-milestone').textContent = milestone
        ? `距下一里程碑 ${milestone} 城还差 ${milestone - n} 座 · 距百城还差 ${100 - n} 座`
        : `百城已达成，已到访 ${n} 座城市。`;
      const latest = cities.at(-1);
      const latestButton = panel.querySelector('.hundred-latest button');
      panel.querySelector('.hundred-latest h2').textContent = latest?.name || '还没有到访记录';
      panel.querySelector('.hundred-latest-date').textContent = latest ? `第 ${n} 座 · 首次到访 ${latest.date}` : '';
      latestButton.hidden = !latest;
      latestButton.onclick = latest ? () => summary(latest, n - 1, latestButton) : null;

      const sync = panel.querySelector('.hundred-sync');
      sync.textContent = window.TRAVEL_CONTENT?.getState?.().connected ? '' : '正在显示已保存的足迹。';
      sync.hidden = !sync.textContent;
      if (!sync.hidden) {
        const retry = el('button', '重新同步');
        retry.type = 'button';
        retry.onclick = () => location.reload();
        sync.append(document.createTextNode(' '), retry);
      }
      drawWall();
    }

    function route() {
      const active = location.hash === '#hundred-cities';
      if (active === !panel.hidden) return;
      if (active) {
        savedVisibility = siblings.map(node => node.hidden);
        siblings.forEach(node => { node.hidden = true; });
        panel.hidden = false;
        const saved = history.state?.hundredReturn;
        if (saved) {
          filter = saved.filter;
          listScroll = saved.scrollY;
          const { hundredReturn, ...rest } = history.state;
          history.replaceState(rest, '');
        }
        render();
        document.querySelectorAll('[aria-current="location"]').forEach(node => node.removeAttribute('aria-current'));
        document.querySelector('.mobile-brand-title').textContent = '百城计划';
        requestAnimationFrame(() => {
          window.scrollTo({ top: listScroll, behavior: 'instant' });
          if (saved) {
            const opener = saved.latest ? panel.querySelector('.hundred-latest button')
              : [...grid.querySelectorAll('button[data-city]')].find(button => button.dataset.city === saved.city);
            opener?.focus({ preventScroll: true });
          }
        });
      } else {
        if (dialog.open) {
          afterClose = () => {};
          dialog.close();
        }
        listScroll = window.scrollY;
        siblings.forEach((node, i) => { node.hidden = savedVisibility[i]; });
        panel.hidden = true;
        const target = location.hash || '#map-section';
        window.activateTravelHomeTab?.(target === '#wishlist-panel' ? 'wishlist' : 'journeys', { scrollTarget: target });
        requestAnimationFrame(() => document.getElementById(target.slice(1))?.scrollIntoView({ behavior: 'instant' }));
      }
      document.body.dataset.contentView = active ? 'hundred' : 'home';
      document.querySelectorAll('[data-hundred-link]').forEach(node => {
        if (active) node.setAttribute('aria-current', 'location');
        else node.removeAttribute('aria-current');
      });
    }

    window.addEventListener('hashchange', route);
    window.addEventListener('popstate', route);
    window.addEventListener('pageshow', event => {
      if (event.persisted && history.state?.hundredReturn && returnFocus?.isConnected) {
        window.scrollTo({ top: scrollY, behavior: 'instant' });
        returnFocus.focus({ preventScroll: true });
      }
    });
    route();
  };
})();
