'use strict';
const el = (id) => document.getElementById(id);
let token = '';
function reset() {
  token = '';
  for (const id of ['create', 'directory', 'logout', 'credentials'])
    el(id).hidden = true;
  el('credentials').textContent = '';
  el('items').replaceChildren();
  el('error').textContent = '';
  el('provision').reset();
  el('auth').reset();
  el('login').hidden = false;
}
async function request(path, body) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (!res.ok) {
    if (res.status === 401 && token) reset();
    throw Error(
      {
        400: 'تحقق من الاسم ورقم الهاتف.',
        401: 'تحقق من بيانات الدخول أو سجّل الدخول مجددًا.',
        403: 'لا يملك الحساب هذه الصلاحية.',
        409: 'رقم الدخول مستخدم بالفعل.',
      }[res.status] || 'تعذّر تنفيذ الطلب.',
    );
  }
  return res.json();
}
function showRows(rows) {
  el('items').replaceChildren(
    ...rows.map((text) => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }),
  );
  if (!rows.length) el('items').textContent = 'لا توجد سجلات بعد.';
}
async function refreshOffices() {
  const offices = await request('/offices');
  showRows(offices.map((o) => o.name + ' — ' + o.whatsapp_number));
}
function submit(id, action) {
  el(id).addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      button = form.querySelector('button');
    button.disabled = true;
    el('error').textContent = '';
    try {
      await action(Object.fromEntries(new FormData(form)));
    } catch (e) {
      el('error').textContent = e.message;
    } finally {
      button.disabled = false;
    }
  });
}
submit('auth', async (data) => {
  token = (await request('/admins/login', data)).access_token;
  const account = await request('/admins/me');
  const platform = account.role === 'platform';
  if (platform) await refreshOffices();
  else
    showRows(
      (await request('/properties/mine')).map((p) => p.title + ' — ' + p.price),
    );
  el('heading').textContent = platform
    ? 'المكاتب المسجّلة'
    : 'أحدث عقارات مكتبي';
  el('auth').reset();
  el('login').hidden = true;
  el('create').hidden = !platform;
  el('directory').hidden = false;
  el('logout').hidden = false;
});
submit('provision', async (data) => {
  el('credentials').hidden = true;
  el('credentials').textContent = '';
  const result = await request('/offices', data);
  el('credentials').textContent =
    'سلّم هذه البيانات للمكتب الآن. تظهر كلمة المرور مرة واحدة.\nاسم الدخول: ' +
    result.username +
    '\nكلمة المرور: ' +
    result.password;
  el('credentials').hidden = false;
  el('provision').reset();
  await refreshOffices();
});
el('logout').addEventListener('click', reset);
