const gate = document.getElementById('quoteGate');
const workspace = document.getElementById('quoteWorkspace');

import { groups } from './donation-catalog.js';

async function initialize() {
  const { authClient } = await import('./admin-auth.js');
  const { data, error } = await authClient.auth.getUser();
  if (error || !data.user) {
    gate.textContent = '관리자 콘솔에서 로그인해 주세요.';
    return;
  }
  const { data: admin, error: permissionError } = await authClient.from('site_admins')
    .select('user_id').eq('user_id', data.user.id).maybeSingle();
  if (permissionError || !admin) {
    gate.textContent = '지정 관리자만 이용할 수 있습니다.';
    return;
  }
  renderQuote(authClient);
  gate.hidden = true;
  workspace.hidden = false;
  const { data: listener } = authClient.auth.onAuthStateChange(event => {
    if (event !== 'SIGNED_OUT') return;
    workspace.replaceChildren();
    workspace.hidden = true;
    gate.textContent = '관리자 콘솔에서 다시 로그인해 주세요.';
    gate.hidden = false;
  });
  window.addEventListener('pagehide', () => {
    listener.subscription.unsubscribe();
    workspace.replaceChildren();
    workspace.hidden = true;
  }, { once: true });
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });
}

function renderQuote(authClient) {
  workspace.innerHTML = `
    <form class="quote-character">
      <details class="q-frame"><summary>고객 신청 내역</summary><p id="requestInboxStatus" role="status"></p><button type="button" class="btn btn-secondary" id="loadRequests">최근 신청 불러오기</button><ul id="requestInbox"></ul></details>
      <section class="q-frame q-character-window">
        <header class="q-heading"><h2>캐릭터창</h2><span id="slotCount"></span></header>
        <div class="q-character-fields">
          <label>캐릭터명<input class="input" name="character" maxlength="80" placeholder="캐릭터 이름" required></label>
          <label>담당자<input class="input" name="assignee" maxlength="80" placeholder="담당자 이름" required></label>
        </div>
        <div class="q-equipment">
          <div class="q-slots" id="leftSlots" aria-label="장비 슬롯 왼쪽"></div>
          <div class="q-portrait" aria-hidden="true">
            <div class="q-warrior"><i class="q-sword"></i><i class="q-cape"></i><i class="q-legs"></i><i class="q-arms"></i><i class="q-armor"></i><i class="q-helm"></i></div>
          </div>
          <div class="q-slots" id="rightSlots" aria-label="오른쪽 장비 슬롯"></div>
          <div class="q-slot-strip" id="bottomSlots" aria-label="하단 장비 슬롯"></div>
        </div>
      </section>
      <section class="q-frame">
        <header class="q-heading"><h2>아이템 선택</h2></header>
        <div class="q-tabs" id="categories" role="group" aria-label="아이템 종류"></div>
        <div class="q-items" id="catalog"></div>
      </section>
      <section class="q-frame"><label>요청사항<textarea class="input" name="notes" rows="3" maxlength="1000" placeholder="담당자가 확인할 내용"></textarea></label></section>
    </form>
    <aside class="q-frame quote-summary">
      <header class="q-heading"><h2>견적창</h2><span id="itemCount"></span></header>
      <p class="muted" id="quoteHint">장비 슬롯이나 아이템을 눌러 견적에 담으세요.</p>
      <div id="quoteItems"></div>
      <div class="q-total"><strong>총액</strong><output id="quoteTotal" aria-live="polite">—</output></div>
      <details class="q-message"><summary>전달 문구 미리보기</summary><textarea id="quoteMessage" class="input" rows="8" readonly aria-label="담당자 전달 문구"></textarea></details>
      <button type="button" class="btn btn-primary" id="copyQuote">전달 문구 복사</button>
      <p id="copyStatus" role="status"></p>
    </aside>
    <template id="quoteItemTemplate">
      <article class="quote-row">
        <div class="q-row-heading"><strong></strong><button type="button" class="q-remove">삭제</button></div>
        <div class="q-cost">
          <label>수량<input class="input" type="number" min="1" max="9999" step="1" value="1" required></label>
          <label>단가(원)<input class="input" type="number" min="0" max="999999999" step="1" placeholder="단가 입력" required></label>
        </div>
        <output class="q-subtotal"></output>
      </article>
    </template>`;

  const find = id => document.getElementById(id);
  const form = workspace.querySelector('form');
  const items = find('quoteItems');
  const message = find('quoteMessage');
  const copy = find('copyQuote');
  const status = find('copyStatus');
  const rows = new Map();
  const currency = new Intl.NumberFormat('ko-KR');
  const won = amount => currency.format(amount) + '원';

  function update() {
    const lines = [];
    let total = 0;
    for (const [name, row] of rows) {
      const [quantity, price] = row.querySelectorAll('input');
      const subtotal = row.querySelector('output');
      if (!quantity.validity.valid || !price.validity.valid) {
        subtotal.value = '단가와 수량을 확인해 주세요.';
        continue;
      }
      const amount = quantity.valueAsNumber * price.valueAsNumber;
      total += amount;
      subtotal.value = won(amount);
      lines.push(name + ' × ' + quantity.value + ' · ' + won(price.valueAsNumber) + ' = ' + won(amount));
    }
    for (const button of workspace.querySelectorAll('[data-product]')) {
      const selected = rows.has(button.dataset.product);
      button.setAttribute('aria-pressed', String(selected));
      button.querySelector('small').textContent = selected ? '담김' : '담기';
    }
    const equipmentCount = groups[0][1].filter(([, name]) => rows.has(name)).length;
    find('slotCount').textContent = equipmentCount + ' / ' + groups[0][1].length;
    find('itemCount').textContent = rows.size + '개 항목';
    find('quoteHint').hidden = rows.size > 0;
    const complete = rows.size > 0 && lines.length === rows.size && Number.isSafeInteger(total);
    find('quoteTotal').value = complete ? won(total) : '—';
    const character = form.elements.character.value.trim();
    const assignee = form.elements.assignee.value.trim();
    const notes = form.elements.notes.value.trim();
    copy.disabled = !complete || !character || !assignee;
    message.value = copy.disabled ? '' : [
      '[프리수 후원 견적]', '캐릭터명: ' + character, '담당자: ' + assignee,
      '', ...lines, '', '총액: ' + won(total), ...(notes ? ['요청사항: ' + notes] : [])
    ].join('\n');
    status.textContent = '';
  }

  function removeItem(name) {
    rows.get(name).remove();
    rows.delete(name);
    update();
  }

  function productButton([label, name, symbol], className) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.product = name;
    const icon = document.createElement('span');
    icon.className = 'q-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = symbol;
    const title = document.createElement('strong');
    title.textContent = label;
    button.append(icon, title, document.createElement('small'));
    button.addEventListener('click', () => {
      if (rows.has(name)) removeItem(name);
      else { appendItem(name, 1); update(); }
    });
    return button;
  }

  function appendItem(name, quantity) {
    const row = find('quoteItemTemplate').content.firstElementChild.cloneNode(true);
    row.querySelector('strong').textContent = name;
    row.querySelector('input').value = String(quantity);
    const remove = row.querySelector('button');
    remove.setAttribute('aria-label', name + ' 삭제');
    remove.onclick = () => {
      removeItem(name);
      const origin = [...workspace.querySelectorAll('[data-product]')].find(button => button.dataset.product === name);
      (origin || find('categories').querySelector('[aria-pressed="true"]')).focus();
    };
    rows.set(name, row);
    items.append(row);
  }

  function loadIntoQuote(request) {
    const fields = form.elements;
    if ((rows.size || fields.character.value || fields.notes.value) && !window.confirm('작성 중인 품목과 요청사항을 이 신청 내용으로 바꿀까요?')) return;
    rows.clear();
    items.replaceChildren();
    fields.character.value = request.character_name;
    fields.notes.value = request.notes;
    const quantities = new Map();
    request.items.forEach((name, index) => quantities.set(name, Math.min(9999, (quantities.get(name) || 0) + request.quantities[index])));
    for (const [name, quantity] of quantities) appendItem(name, quantity);
    update();
    fields.assignee.focus();
  }

  find('loadRequests').onclick = async event => {
    const button = event.currentTarget;
    const notice = find('requestInboxStatus');
    const inbox = find('requestInbox');
    button.disabled = true;
    notice.textContent = '고객 신청을 불러오는 중입니다.';
    try {
      const {data, error} = await authClient.from('donation_requests')
        .select('id,created_at,character_name,contact,notes,items,quantities')
        .order('created_at', {ascending:false}).limit(30);
      if (error) throw error;
      inbox.replaceChildren(...data.map(request => {
        const entry = document.createElement('li');
        const summary = document.createElement('p');
        const date = new Date(request.created_at).toLocaleString('ko-KR', {timeZone:'Asia/Seoul'});
        summary.textContent = date + ' · ' + request.character_name + ' · ' + request.contact;
        const products = document.createElement('p');
        products.textContent = request.items.map((name, index) => name + ' × ' + request.quantities[index]).join(', ');
        const load = document.createElement('button');
        load.type = 'button';
        load.className = 'btn btn-secondary';
        load.textContent = '견적에 불러오기';
        load.onclick = () => loadIntoQuote(request);
        entry.append(summary, products, load);
        return entry;
      }));
      notice.textContent = data.length ? '최근 신청 ' + data.length + '건' : '접수된 신청이 없습니다.';
    } catch {
      notice.textContent = '신청을 불러오지 못했습니다. 다시 시도해 주세요.';
    } finally {
      button.disabled = false;
    }
  };

  const categories = find('categories');
  const catalog = find('catalog');
  groups.forEach(([name, products], index) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.textContent = name;
    tab.setAttribute('aria-pressed', 'false');
    tab.addEventListener('click', () => {
      for (const sibling of categories.children) sibling.setAttribute('aria-pressed', String(sibling === tab));
      catalog.replaceChildren(...products.map(product => productButton(product, 'q-item')));
      update();
    });
    categories.append(tab);
    if (index === 0) tab.click();
  });
  groups[0][1].forEach((product, index) => {
    const slotGroup = ['rightSlots', 'bottomSlots', 'bottomSlots', 'rightSlots', 'leftSlots', 'rightSlots', 'leftSlots', 'rightSlots', 'bottomSlots', 'bottomSlots'][index];
    find(slotGroup).append(productButton(product, 'q-slot'));
  });

  form.addEventListener('submit', event => event.preventDefault());
  workspace.addEventListener('input', update);
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message.value);
      status.textContent = '전달 문구를 복사했습니다.';
    } catch {
      message.closest('details').open = true;
      message.focus();
      message.select();
      status.textContent = '자동 복사에 실패했습니다. 선택된 문구를 복사해 주세요.';
    }
  });
  update();
}

initialize().catch(() => {
  gate.textContent = '관리자 인증을 확인할 수 없습니다. 관리자 콘솔에서 다시 시도해 주세요.';
});
