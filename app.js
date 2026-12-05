(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Метрика: цели (на проде подставить номер счётчика) ---------- */
  const goal = (name, params) => { try { window.ym && ym(window.YM_ID, 'reachGoal', name, params); } catch (e) {} };

  /* ---------- Открыто / закрыто по времени Челябинска (UTC+5) ---------- */
  const now = new Date(Date.now() + (5 * 60 + new Date().getTimezoneOffset()) * 60000);
  const day = now.getDay(), hour = now.getHours() + now.getMinutes() / 60;
  const [o, c] = day === 0 ? [10, 16] : [9, 21];
  const isOpen = hour >= o && hour < c;
  const nextOpen = (hour >= c ? ((day + 1) % 7 === 0 ? 10 : 9) : o);
  const st = $('[data-open-status]');
  if (st) st.textContent = isOpen ? `● Открыто до ${c}:00` : `Откроемся ${hour >= c ? 'завтра' : 'сегодня'} в ${nextOpen}:00`;
  const nb = $('[data-now-big]'), nt = $('[data-now-text]'), nd = $('.nowcard__dot');
  if (nb) {
    if (isOpen) { nb.textContent = `до ${c}:00`; nt.textContent = 'Сейчас открыто. Перезвоним за 15 минут'; }
    else { nb.textContent = `${nextOpen}:00`; nt.textContent = `Откроемся ${hour >= c ? 'завтра' : 'сегодня'}. Оставьте заявку, перезвоним утром`; nd.classList.add('off'); }
  }

  /* ---------- Шапка, бургер, нижняя панель ---------- */
  const mbar = $('.mbar'), heroForm = $('.hero .lineform');
  const onScroll = () => {
    if (mbar && heroForm) {
      const r = heroForm.getBoundingClientRect();
      mbar.classList.toggle('is-on', r.bottom < 0 || r.top > innerHeight - 200);
    }
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const burger = $('.burger'), mnav = $('.mnav');
  burger.addEventListener('click', () => {
    const open = burger.getAttribute('aria-expanded') !== 'true';
    burger.setAttribute('aria-expanded', open); mnav.hidden = !open;
  });
  $$('a', mnav).forEach(a => a.addEventListener('click', () => { burger.setAttribute('aria-expanded', false); mnav.hidden = true; }));

  $$('a[href^="tel:"]').forEach(a => a.addEventListener('click', () => goal('call', { place: a.dataset.goal || 'other' })));

  /* ---------- Маска телефона ---------- */
  const fmt = v => {
    let d = v.replace(/\D/g, '');
    if (d[0] === '8') d = '7' + d.slice(1);
    if (d && d[0] !== '7') d = '7' + d;
    d = d.slice(0, 11);
    const p = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)];
    let out = '+7';
    if (d.length > 1) out += ' (' + p[0];
    if (d.length >= 4) out += ') ' + p[1];
    if (d.length >= 7) out += '-' + p[2];
    if (d.length >= 9) out += '-' + p[3];
    return out;
  };
  const bindTel = i => {
    i.addEventListener('focus', () => { if (!i.value) i.value = '+7 ('; });
    i.addEventListener('blur', () => { if (i.value.replace(/\D/g, '').length <= 1) i.value = ''; });
    i.addEventListener('input', () => { i.value = fmt(i.value); i.classList.remove('is-error'); });
  };
  $$('input[type=tel]').forEach(bindTel);

  /* ---------- Отправка форм ----------
     Прототип: заявки никуда не уходят.
     На проде — POST на /local/ajax/send.php (поля user_name, user_tel, form_subject, website),
     как в текущих формах сайта. */
  const send = async data => { await new Promise(r => setTimeout(r, 600)); return { ok: true, data }; };
  const esc = s => s.replace(/[<>&"]/g, '');

  const bindForm = form => form.addEventListener('submit', async e => {
    e.preventDefault();
    const tel = form.querySelector('input[type=tel]');
    if (tel.value.replace(/\D/g, '').length !== 11) { tel.classList.add('is-error'); tel.focus(); return; }
    if (form.website && form.website.value) return;
    const btn = form.querySelector('button:not([type=button])');
    btn.disabled = true; btn.querySelector('span').textContent = 'Отправляем…';
    const fd = Object.fromEntries(new FormData(form));
    fd.form_subject = [form.dataset.form, fd.topic].filter(Boolean).join(' — ');
    await send(fd);
    goal('lead', { form: form.dataset.form });
    const name = (fd.user_name || '').trim();
    form.innerHTML = `<div class="form-ok"><span class="mono">Заявка принята</span>
      <p class="form-ok__t">${name ? 'Спасибо, ' + esc(name) + '!' : 'Спасибо!'}</p>
      <p>${isOpen ? 'Администратор перезвонит в течение 15 минут.' : 'Мы сейчас закрыты — перезвоним сразу после открытия.'} Пн–Сб 9:00–21:00, Вс 10:00–16:00.</p></div>`;
  });
  $$('form[data-form]').forEach(bindForm);

  /* ---------- Модалка ---------- */
  const modal = $('.modal'), mForm = $('form', modal), mTpl = mForm.innerHTML;
  let lastFocus;
  const openModal = (subject, title, sub) => {
    lastFocus = document.activeElement;
    if (!mForm.querySelector('input[type=tel]')) { mForm.innerHTML = mTpl; bindTel(mForm.querySelector('input[type=tel]')); }
    mForm.topic.value = subject || '';
    const doc = subject && subject.startsWith('Врач: ') ? subject.slice(6) : '';
    $('#mTitle').textContent = title || (doc ? 'Запись к врачу' : 'Запись на приём');
    $('[data-modal-sub]').textContent = sub || (doc ? `${doc} · перезвоним за 15 минут и подберём время` : 'Администратор перезвонит в течение 15 минут');
    $('[data-modal-label]').textContent = subject && !doc && subject.length < 40 ? subject : 'Запись 01 / 01';
    modal.hidden = false; document.body.style.overflow = 'hidden';
    setTimeout(() => mForm.querySelector('input[name=user_name]')?.focus(), 60);
    goal('modal_open', { from: subject });
  };
  const closeModal = () => { modal.hidden = true; document.body.style.overflow = ''; lastFocus && lastFocus.focus(); };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-modal]');
    if (b) { e.preventDefault(); openModal(b.dataset.modal); }
  });
  $('.modal__x').addEventListener('click', closeModal);
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });

  /* ---------- Квиз ---------- */
  const quiz = $('.quiz');
  if (quiz) {
    const ans = [];
    const go = n => {
      $$('.quiz__step', quiz).forEach(s => s.classList.toggle('is-active', +s.dataset.step === n));
      $('.quiz__bar i', quiz).style.width = (n / 3 * 100) + '%';
      $('[data-quiz-n]', quiz).textContent = n;
      $('.quiz__h', quiz).textContent = ['Что вас беспокоит?', 'Когда удобно прийти?', 'Куда перезвонить?'][n - 1];
    };
    $$('.tile', quiz).forEach(t => t.addEventListener('click', () => {
      const step = +t.closest('.quiz__step').dataset.step;
      $$('.tile', t.parentNode).forEach(x => x.classList.toggle('is-picked', x === t));
      ans[step - 1] = t.dataset.val;
      if (step === 1) goal('quiz_start');
      setTimeout(() => {
        if (step === 2) {
          $('[name=topic]', quiz).value = ans.join(' / ');
          $('[data-quiz-summary]', quiz).textContent = `«${ans[0]}», ${ans[1].toLowerCase()}. Подберём врача и свободное время, сориентируем по стоимости.`;
        }
        go(step + 1);
        if (step === 2) setTimeout(() => $('input[type=tel]', quiz).focus({ preventScroll: true }), 100);
      }, 220);
    }));
    $$('.quiz__back', quiz).forEach(b => b.addEventListener('click', () => go(+b.closest('.quiz__step').dataset.step - 1)));
  }

  /* ---------- Шаги первого визита: бегущая подсветка ---------- */
  const segs = $$('[data-track] .seg');
  if (segs.length && !reduce) {
    let k = 0;
    const tick = () => { segs.forEach((s, i) => s.classList.toggle('is-on', i === k)); k = (k + 1) % segs.length; };
    tick(); setInterval(tick, 1600);
  } else segs[2]?.classList.add('is-on');

  /* ---------- Услуги: смена фото при наведении ---------- */
  const sImg = $('[data-svc-img]'), sTag = $('[data-svc-tag]');
  let cur = 'cab1';
  $$('[data-rows] .row').forEach(r => r.addEventListener('mouseenter', () => {
    $$('[data-rows] .row').forEach(x => x.classList.toggle('is-active', x === r));
    sTag.textContent = `${$('.row__n', r).textContent} · ${r.dataset.modal}`;
    if (r.dataset.img === cur) return;
    cur = r.dataset.img; sImg.classList.add('swap');
    setTimeout(() => { sImg.src = `img/opt/${cur}.webp`; sImg.onload = () => sImg.classList.remove('swap'); }, 180);
  }));

  /* ---------- До / после ---------- */
  const ba = $('[data-ba]');
  if (ba) {
    const range = $('input', ba);
    range.addEventListener('input', () => ba.style.setProperty('--p', range.value + '%'));
    $$('[data-case]').forEach(b => b.addEventListener('click', () => {
      $$('[data-case]').forEach(x => x.classList.toggle('is-active', x === b));
      const n = b.dataset.case;
      $('.ba__after', ba).src = `img/opt/ba${n}-posle.webp`;
      $('.ba__before img', ba).src = `img/opt/ba${n}-do.webp`;
      range.value = 50; ba.style.setProperty('--p', '50%');
    }));
  }

  /* ---------- Врачи ---------- */
  const doctors = [
    ['Борцов Александр Михайлович', 'Главный врач, ортопед, хирург, имплантолог'],
    ['Борцова Юлия Юрьевна', 'Стоматолог-ортодонт'],
    ['Месмер Татьяна Владимировна', 'Гигиенист стоматологический'],
    ['Бабкина Ольга Аркадьевна', 'Стоматолог-терапевт'],
    ['Роор Богдан Александрович', 'Стоматолог-ортопед'],
    ['Киприянова Анастасия Андреевна', 'Стоматолог-терапевт'],
    ['Казеева Ольга Александровна', 'Терапевт, микроскопист'],
    ['Шафиков Сергей Рузилевич', 'Детский стоматолог'],
    ['Матвеева Татьяна Владимировна', 'Стоматолог-хирург'],
  ];
  const docs = $('[data-docs]');
  if (docs) {
    docs.innerHTML = doctors.map(([n, s], i) => {
      const [f, nm, ...rest] = n.split(' ');
      return `<article class="doc rv">
        <div class="doc__img"><img src="img/opt/d${i + 1}.webp" alt="${n}" loading="lazy"><span class="doc__n mono">${String(i + 1).padStart(2, '0')} / 09</span></div>
        <div class="doc__body"><h3>${f}<br>${nm} ${rest.join(' ')}</h3><p class="mono">${s}</p>
          <button class="pill" data-modal="Врач: ${f} ${nm}"><span>Записаться</span><i class="pill__dot">↗</i></button></div>
      </article>`;
    }).join('');
    $$('[data-scroll]').forEach(b => b.addEventListener('click', () => docs.scrollBy({ left: b.dataset.scroll * 600, behavior: 'smooth' })));
  }

  /* ---------- Счётчики ---------- */
  const countUp = el => {
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), sep = 'sep' in el.dataset;
    if (reduce) return;
    const t0 = performance.now(), dur = 1400;
    const step = t => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      let v = (to * e).toFixed(dec).replace('.', ',');
      if (sep) v = Math.round(to * e).toLocaleString('ru-RU');
      el.textContent = v;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /* ---------- Текст проявляется по словам ---------- */
  const rt = $('[data-reveal-text]');
  if (rt && !reduce) {
    rt.innerHTML = rt.innerHTML.split(/(\s+)/).map(w => /^\s+$/.test(w) ? w : `<span class="w">${w}</span>`).join('');
    const words = $$('.w', rt);
    const upd = () => {
      const r = rt.getBoundingClientRect();
      const k = Math.min(1, Math.max(0, (innerHeight * .85 - r.top) / (r.height + innerHeight * .35)));
      const n = Math.round(words.length * k);
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    };
    addEventListener('scroll', upd, { passive: true }); upd();
  }

  /* ---------- Появление + параллакс ---------- */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      $$('[data-count]', e.target).forEach(countUp);
      if (e.target.dataset.count) countUp(e.target);
      io.unobserve(e.target);
    }), { rootMargin: '0px 0px -10% 0px' });
    $$('.sec__labels, .svc__l, .row, .stats > div, .ba, .cases__l, .rev, .ticket, .dcard, .credit, .faq__list details, .final > *, .contacts > *, .huge, .big, .nowcard, .bub').forEach(el => el.classList.add('rv'));
    $$('.blur-in, .rv, .meter').forEach(el => io.observe(el));
  } else $$('.blur-in, .rv, .meter').forEach(el => el.classList.add('is-in'));

  const px = $('[data-parallax]');
  if (px && !reduce) {
    const upd = () => {
      const r = px.parentNode.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      px.style.transform = `translateY(${(r.top / innerHeight) * -6}%) scale(1.02)`;
    };
    addEventListener('scroll', upd, { passive: true }); upd();
  }

  /* ---------- Мягкий exit-intent (десктоп, раз за сессию, не раньше 25 с) ---------- */
  const t0 = Date.now();
  let seen = false; try { seen = sessionStorage.getItem('orts_exit') === '1'; } catch (e) {}
  if (matchMedia('(pointer:fine)').matches) {
    document.addEventListener('mouseout', e => {
      if (seen || e.relatedTarget || e.clientY > 10 || Date.now() - t0 < 25000 || !modal.hidden) return;
      seen = true; try { sessionStorage.setItem('orts_exit', '1'); } catch (er) {}
      openModal('Exit-intent', 'Остались вопросы?', 'Оставьте номер — администратор перезвонит за 15 минут и ответит на всё, без навязывания.');
    });
  }
})();
