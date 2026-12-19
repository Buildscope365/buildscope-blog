(() => {
  const books = document.querySelector('#books');
  if (books) {
    fetch('/api/members/books', { credentials: 'same-origin', cache: 'no-store' }).then(r => { if (!r.ok) throw Error(); return r.json(); }).then(items => {
      const search = document.querySelector('#search');
      const render = () => {
        books.replaceChildren();
        for (const book of items.filter(b => `${b.episode} ${b.title} ${b.category}`.toLowerCase().includes(search.value.toLowerCase()))) {
          const card = document.createElement('article'); card.className = 'card';
          const link = document.createElement('a'); link.href = `/members/reader/${encodeURIComponent(book.slug)}/`; link.textContent = `${book.episode}｜${book.title}`;
          const subtitle = document.createElement('p'); subtitle.textContent = `${book.subtitle} · ${book.category} · 續讀第 ${book.page} 頁`;
          card.append(link, subtitle); books.append(card);
        }
      }; search.addEventListener('input', render); render();
    }).catch(() => { books.textContent = '閱讀庫暫時無法載入，請稍後再試。'; });
  }
  const img = document.querySelector('#page'); if (!img) return;
  const frame = document.querySelector('#frame'), counter = document.querySelector('#counter');
  const prev = document.querySelector('#prev'), next = document.querySelector('#next');
  let page = 1, startX = null;
  const paint = () => {
    img.alt = `NEC-006 漫畫 P${String(page).padStart(2, '0')}/10`;
    img.src = `/api/members/books/nec-006/${String(page).padStart(2, '0')}`;
    counter.textContent = `${page} / 10`; prev.disabled = page === 1; next.disabled = page === 10;
    fetch('/api/members/progress', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({slug:'nec-006',page}) }).catch(() => {});
  };
  const step = n => { page = Math.max(1,Math.min(10,page+n)); paint(); };
  prev.addEventListener('click', () => step(-1)); next.addEventListener('click', () => step(1));
  document.querySelector('#zoom').addEventListener('click', () => frame.classList.toggle('zoom'));
  document.querySelector('#fullscreen').addEventListener('click', () => frame.requestFullscreen?.());
  frame.addEventListener('touchstart', e => { startX = e.touches[0]?.clientX ?? null; }, { passive: true });
  frame.addEventListener('touchend', e => { if (startX === null || frame.classList.contains('zoom')) return; const dx = (e.changedTouches[0]?.clientX ?? startX) - startX; if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1); startX = null; }, { passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  fetch('/api/members/books', {cache:'no-store'}).then(r => r.json()).then(items => { page = Math.min(10, Math.max(1, Number(items.find(b => b.slug === 'nec-006')?.page) || 1)); paint(); }).catch(paint);
})();
