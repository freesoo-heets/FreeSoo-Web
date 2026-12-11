import { groups } from './donation-catalog.js';

const byId = id => document.getElementById(id);
const form = byId('request-form');
const status = byId('request-status');
const submit = byId('submit-request');
const selected = new Map();
let pending;

function addChoice([label, name, icon], parent) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pick-item';
  button.dataset.product = name;
  const glyph = document.createElement('span');
  glyph.setAttribute('aria-hidden', 'true');
  glyph.textContent = icon;
  button.append(glyph, label);
  button.setAttribute('aria-pressed', String(selected.has(name)));
  button.onclick = () => {
    if (selected.has(name)) removeChoice(name);
    else selectChoice(name);
  };
  parent.append(button);
}

function syncSelection(name) {
  for (const button of form.querySelectorAll('[data-product]')) {
    if (button.dataset.product === name) button.setAttribute('aria-pressed', String(selected.has(name)));
  }
  byId('empty-selection').hidden = selected.size > 0;
}

function removeChoice(name) {
  selected.get(name).row.remove();
  selected.delete(name);
  syncSelection(name);
}

function selectChoice(name) {
  const row = document.createElement('li');
  row.className = 'selected-row';
  const quantity = document.createElement('input');
  quantity.type = 'number';
  quantity.required = true;
  quantity.min = '1';
  quantity.max = '9999';
  quantity.value = '1';
  quantity.setAttribute('aria-label', name + ' 수량');
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = '빼기';
  remove.setAttribute('aria-label', name + ' 빼기');
  remove.onclick = () => {
    removeChoice(name);
    const original = [...form.querySelectorAll('[data-product]')].find(button => button.dataset.product === name);
    (original || byId('catalog-tabs').querySelector('[aria-pressed="true"]')).focus();
  };
  row.append(name, quantity, remove);
  byId('selected-items').append(row);
  selected.set(name, {row, quantity});
  syncSelection(name);
}

groups[0][1].forEach((item, index) => addChoice(item, byId(index < 5 ? 'slots-left' : 'slots-right')));
for (const [name, items] of groups) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.setAttribute('aria-pressed', 'false');
  button.onclick = () => {
    for (const other of byId('catalog-tabs').children) other.setAttribute('aria-pressed', String(other === button));
    const list = byId('catalog-items');
    list.replaceChildren();
    items.forEach(item => addChoice(item, list));
  };
  byId('catalog-tabs').append(button);
}
byId('catalog-tabs').firstElementChild.click();

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  if (!selected.size) {
    status.textContent = '신청할 아이템을 하나 이상 선택해 주세요.';
    byId('slots-left').firstElementChild.focus();
    return;
  }
  const character = form.elements.character.value.trim();
  const contact = form.elements.contact.value.trim();
  if (!character || contact.length < 3) {
    status.textContent = '캐릭터명과 답변 받을 연락처를 확인해 주세요.';
    (character ? form.elements.contact : form.elements.character).focus();
    return;
  }
  const payload = {
    character_name: character,
    contact,
    notes: form.elements.notes.value.trim(),
    items: [...selected.keys()],
    quantities: [...selected.values()].map(({quantity}) => quantity.valueAsNumber)
  };
  const snapshot = JSON.stringify(payload);
  if (pending?.snapshot !== snapshot) pending = {id: crypto.randomUUID(), snapshot};
  const id = pending.id;
  submit.disabled = true;
  status.textContent = '신청을 접수하는 중입니다.';
  try {
    const config = await fetch('/api/config', {cache:'no-store'});
    if (!config.ok) throw Error('Configuration unavailable');
    const {url, anonKey} = await config.json();
    const response = await fetch(new URL('/rest/v1/donation_requests', url), {
      method: 'POST',
      headers: {'Content-Type': 'application/json', apikey: anonKey, Prefer: 'return=minimal'},
      body: JSON.stringify({id, ...payload})
    });
    if (!response.ok && !(response.status === 409 && (await response.json()).code === '23505')) {
      throw Error('Submission unavailable');
    }
    form.hidden = true;
    form.reset();
    byId('receipt-number').textContent = id;
    const success = byId('request-success');
    success.hidden = false;
    success.querySelector('h2').focus();
  } catch {
    status.textContent = '신청을 접수하지 못했습니다. 잠시 뒤 다시 눌러 주세요.';
  } finally {
    submit.disabled = false;
  }
});
