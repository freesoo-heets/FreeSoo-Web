const gate = document.getElementById('quoteGate');
const workspace = document.getElementById('quoteWorkspace');

const products = [
  '기본후원', '장신구 · 투구', '장신구 · 벨트', '장신구 · 신발',
  '장신구 · 목걸이', '장신구 · 팔찌1', '장신구 · 팔찌2', '장신구 · 반지1',
  '장신구 · 반지2', '보호 반지', '마비 반지', '각성', '야망',
  '행운 목걸이 · 신규', '행운 목걸이 · 이월',
  '신비의신주 · 투구', '신비의신주 · 벨트', '신비의신주 · 신발',
  '피해증가', '피해감소'
];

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
  renderQuote();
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

function renderQuote() {
  workspace.innerHTML = `
    <form class="hero-panel">
      <h2>상담 정보</h2>
      <label>캐릭터명<input class="input" name="character" maxlength="80" required></label>
      <label>담당자<input class="input" name="assignee" maxlength="80" required></label>
      <label>요청사항<textarea class="input" name="notes" rows="3" maxlength="1000"></textarea></label>
      <fieldset>
        <legend>견적 항목</legend>
        <p class="muted">항목을 선택하고 운영 가격표의 원 단위 단가를 입력해 주세요.</p>
        <div id="quoteItems"></div>
      </fieldset>
      <div class="controls"><button type="button" class="btn btn-secondary" id="addQuoteItem">항목 추가</button></div>
    </form>
    <section class="hero-panel quote-summary">
      <h2>견적 요약</h2>
      <ul id="quoteLines"></ul>
      <p><strong>총액</strong> <output id="quoteTotal" aria-live="polite">—</output></p>
      <label for="quoteMessage">담당자 전달 문구</label>
      <textarea id="quoteMessage" class="input" rows="10" readonly></textarea>
      <button type="button" class="btn btn-primary" id="copyQuote">전달 문구 복사</button>
      <p id="copyStatus" role="status"></p>
    </section>
    <template id="quoteItemTemplate">
      <div class="quote-row">
        <label>항목<select class="select" required><option value="">항목 선택</option></select></label>
        <label>수량<input class="input" type="number" min="1" max="9999" step="1" value="1" required></label>
        <label>단가(원)<input class="input" type="number" min="0" max="999999999" step="1" required></label>
        <button type="button" class="btn btn-secondary" aria-label="견적 항목 삭제">삭제</button>
      </div>
    </template>`;

  const find = id => document.getElementById(id);
  const form = workspace.querySelector('form');
  const items = find('quoteItems');
  const message = find('quoteMessage');
  const copy = find('copyQuote');
  const status = find('copyStatus');
  const currency = new Intl.NumberFormat('ko-KR');
  const won = amount => currency.format(amount) + '원';

  function update() {
    const lines = [];
    let total = 0;
    for (const row of items.children) {
      const [product, quantity, price] = row.querySelectorAll('select,input');
      if (![product, quantity, price].every(input => input.validity.valid)) continue;
      const subtotal = quantity.valueAsNumber * price.valueAsNumber;
      total += subtotal;
      lines.push(product.value + ' × ' + quantity.value + ' · ' + won(price.valueAsNumber) + ' = ' + won(subtotal));
    }
    find('quoteLines').replaceChildren(...lines.map(line => {
      const item = document.createElement('li');
      item.textContent = line;
      return item;
    }));
    const complete = lines.length > 0 && lines.length === items.children.length && Number.isSafeInteger(total);
    find('quoteTotal').textContent = complete ? won(total) : '—';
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

  function addItem(focus = true) {
    const row = find('quoteItemTemplate').content.firstElementChild.cloneNode(true);
    const product = row.querySelector('select');
    for (const label of products) product.add(new Option(label, label));
    row.querySelector('button').addEventListener('click', () => {
      row.remove();
      find('addQuoteItem').focus();
      update();
    });
    items.append(row);
    if (focus) product.focus();
    update();
  }

  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', update);
  find('addQuoteItem').addEventListener('click', () => addItem());
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message.value);
      status.textContent = '전달 문구를 복사했습니다.';
    } catch {
      message.focus();
      message.select();
      status.textContent = '자동 복사에 실패했습니다. 선택된 문구를 복사해 주세요.';
    }
  });
  addItem(false);
}

initialize().catch(() => {
  gate.textContent = '관리자 인증을 확인할 수 없습니다. 관리자 콘솔에서 다시 시도해 주세요.';
});
