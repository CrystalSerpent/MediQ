// Mengubah halaman yang sudah ter-render menjadi SVG berlapis untuk diimpor ke Figma.
// Teks tetap teks, kotak tetap kotak (sudut membulat), ikon tetap vektor, foto ditanam.
// Dipakai oleh export.html: window.exportSvg(document, judul) -> string SVG.
(function () {
  const px = (v) => parseFloat(v) || 0;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const visible = (c) => c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c);
  const slug = (t) => String(t || '').trim().replace(/\s+/g, ' ').slice(0, 48);

  async function toDataUrl(url) {
    const res = await fetch(url);
    const blob = await res.blob();
    return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
  }

  // ::before/::after berisi "" / "teks" / attr(x) dijadikan elemen sungguhan supaya terbaca.
  function materializePseudos(doc) {
    const win = doc.defaultView;
    const made = [];
    doc.body.querySelectorAll('*').forEach((el) => {
      if (el.closest('svg')) return;
      for (const which of ['::before', '::after']) {
        const cs = win.getComputedStyle(el, which);
        let content = cs.content;
        if (!content || content === 'none' || content === 'normal') continue;
        let text = '';
        const attr = content.match(/^attr\(([\w-]+)\)$/);
        if (attr) text = el.getAttribute(attr[1]) || '';
        else if (/^".*"$/.test(content)) text = content.slice(1, -1);
        else continue;
        const span = doc.createElement('span');
        span.textContent = text;
        span.setAttribute('data-pseudo', which);
        const props = ['position', 'display', 'left', 'top', 'right', 'bottom', 'width', 'height', 'margin', 'padding',
          'background-color', 'border-radius', 'color', 'font', 'opacity', 'transform', 'flex', 'z-index',
          'vertical-align', 'aspect-ratio', 'inset', 'box-sizing', 'text-align', 'align-self'];
        span.style.cssText = props.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';');
        if (which === '::before') el.insertBefore(span, el.firstChild); else el.appendChild(span);
        made.push(el);
      }
      if (made[made.length - 1] === el) el.classList.add('__nopseudo');
    });
    const style = doc.createElement('style');
    style.textContent = '.__nopseudo::before,.__nopseudo::after{content:none!important}';
    doc.head.appendChild(style);
  }

  window.exportSvg = async function exportSvg(doc, title) {
    const win = doc.defaultView;
    await doc.fonts.ready;
    materializePseudos(doc);
    await new Promise((r) => setTimeout(r, 50));

    const root = doc.documentElement;
    const W = Math.round(doc.documentElement.scrollWidth);
    const H = Math.round(Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight));
    const sx = win.scrollX, sy = win.scrollY;
    const ctx = doc.createElement('canvas').getContext('2d');
    const out = [];
    let n = 0;
    const abs = (r) => ({ x: r.left + sx, y: r.top + sy, w: r.width, h: r.height });

    const bodyBg = win.getComputedStyle(doc.body).backgroundColor;
    out.push(`<rect id="Latar" width="${W}" height="${H}" fill="${visible(bodyBg) ? bodyBg : '#FFFFFF'}"/>`);

    function hiddenBox(el, cs) {
      const r = el.getBoundingClientRect();
      if (cs.display === 'none' || cs.visibility === 'hidden' || px(cs.opacity) === 0) return true;
      if ((r.width <= 1 || r.height <= 1) && cs.overflow === 'hidden') return true; // visually-hidden
      if (r.bottom + sy < 0) return true; // skip-link di luar layar
      return false;
    }

    function shape(el, cs) {
      const b = abs(el.getBoundingClientRect());
      if (b.w <= 0 || b.h <= 0) return;
      const bg = cs.backgroundColor;
      const bw = px(cs.borderTopWidth), bb = px(cs.borderBottomWidth);
      const allBorders = bw > 0 && px(cs.borderLeftWidth) > 0 && px(cs.borderRightWidth) > 0 && bb > 0;
      const rad = Math.min(px(cs.borderTopLeftRadius), b.w / 2, b.h / 2);
      const op = px(cs.opacity) < 1 ? ` opacity="${cs.opacity}"` : '';
      const name = esc('Bidang ' + (slug(el.getAttribute('aria-label') || el.className || el.tagName.toLowerCase()) || 'kotak'));
      if (visible(bg) || (allBorders && visible(cs.borderTopColor))) {
        let a = `<rect id="${name}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"`;
        if (rad) a += ` rx="${rad}"`;
        a += ` fill="${visible(bg) ? bg : 'none'}"`;
        if (allBorders && visible(cs.borderTopColor)) a += ` stroke="${cs.borderTopColor}" stroke-width="${bw}"`;
        out.push(a + op + '/>');
      }
      if (!allBorders) {
        if (bb > 0 && visible(cs.borderBottomColor)) out.push(`<rect id="Garis ${++n}" x="${b.x}" y="${b.y + b.h - bb}" width="${b.w}" height="${bb}" fill="${cs.borderBottomColor}"/>`);
        if (bw > 0 && visible(cs.borderTopColor)) out.push(`<rect id="Garis ${++n}" x="${b.x}" y="${b.y}" width="${b.w}" height="${bw}" fill="${cs.borderTopColor}"/>`);
        const br = px(cs.borderRightWidth);
        if (br > 0 && visible(cs.borderRightColor) && !allBorders) out.push(`<rect id="Garis ${++n}" x="${b.x + b.w - br}" y="${b.y}" width="${br}" height="${b.h}" fill="${cs.borderRightColor}"/>`);
      }
    }

    function text(str, el, rect) {
      const cs = win.getComputedStyle(el);
      const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      const size = px(cs.fontSize);
      ctx.font = `${cs.fontWeight} ${size}px "${fam}"`;
      const m = ctx.measureText('Hg');
      const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
      const baseline = rect.y + (rect.h - (asc + desc)) / 2 + asc;
      const deco = cs.textDecorationLine.includes('line-through') ? ' text-decoration="line-through"' : '';
      const spacing = px(cs.letterSpacing) ? ` letter-spacing="${px(cs.letterSpacing)}"` : '';
      out.push(`<text id="${esc(slug(str))}" x="${rect.x.toFixed(2)}" y="${baseline.toFixed(2)}" font-family="${esc(fam)}" font-size="${size}" font-weight="${cs.fontWeight}" fill="${cs.color}"${spacing}${deco} xml:space="preserve">${esc(str)}</text>`);
    }

    function textNode(node) {
      const el = node.parentElement;
      const cs = win.getComputedStyle(el);
      const size = px(cs.fontSize);
      const range = doc.createRange();
      const lines = [];
      const t = node.textContent;
      for (let i = 0; i < t.length; i += 1) {
        range.setStart(node, i); range.setEnd(node, i + 1);
        const rc = range.getClientRects()[0];
        if (!rc || rc.width === 0 && t[i] !== ' ') continue;
        let line = lines.find((l) => Math.abs(l.top - rc.top) < size * 0.5);
        if (!line) { line = { top: rc.top, h: rc.height, left: rc.left, s: '' }; lines.push(line); }
        line.s += t[i];
        line.left = Math.min(line.left, rc.left);
      }
      for (const l of lines) {
        const lead = l.s.length - l.s.replace(/^\s+/, '').length;
        const s = l.s.trim();
        if (!s) continue;
        let left = l.left;
        if (lead) { // geser ke karakter non-spasi pertama
          const idx = t.indexOf(s[0]);
          range.setStart(node, idx); range.setEnd(node, idx + 1);
          const rc = range.getClientRects()[0]; if (rc) left = rc.left;
        }
        text(s, el, { x: left + sx, y: l.top + sy, h: l.h });
      }
    }

    function formField(el, cs) {
      let value = '';
      if (el.tagName === 'SELECT') value = el.options[el.selectedIndex]?.text || '';
      else value = el.value || el.placeholder || '';
      if (!value || el.type === 'checkbox') return;
      const b = abs(el.getBoundingClientRect());
      const isPlaceholder = !el.value && el.tagName !== 'SELECT';
      const fake = { ...cs };
      const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      const size = px(cs.fontSize);
      const color = isPlaceholder ? '#64748B' : cs.color;
      const x = b.x + px(cs.paddingLeft) + px(cs.borderLeftWidth);
      const y = b.y + b.h / 2 + size * 0.35;
      out.push(`<text id="${esc(slug(value))}" x="${x}" y="${y}" font-family="${esc(fam)}" font-size="${size}" font-weight="${isPlaceholder ? 400 : cs.fontWeight}" fill="${color}">${esc(value)}</text>`);
      if (el.tagName === 'SELECT') {
        const cx = b.x + b.w - 20, cy = b.y + b.h / 2;
        out.push(`<path id="Panah pilihan" d="M${cx - 5} ${cy - 2} l5 5 l5 -5" fill="none" stroke="${cs.color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`);
      }
      return fake;
    }

    function checkbox(el) {
      const b = abs(el.getBoundingClientRect());
      out.push(`<rect id="Kotak centang" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="4" fill="${el.checked ? '#193B59' : '#FFFFFF'}" stroke="#193B59" stroke-width="1.5"/>`);
      if (el.checked) out.push(`<path d="M${b.x + b.w * 0.22} ${b.y + b.h * 0.52} l${b.w * 0.2} ${b.h * 0.2} l${b.w * 0.36} ${-b.h * 0.42}" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`);
    }

    async function image(el) {
      const b = abs(el.getBoundingClientRect());
      if (!b.w || !b.h) return;
      const src = el.currentSrc || el.src;
      const data = await toDataUrl(src);
      out.push(`<image id="${esc(slug(el.alt || 'Gambar'))}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" preserveAspectRatio="none" href="${data}"/>`);
    }

    function inlineSvg(svg) {
      const r = svg.getBoundingClientRect();
      if (!r.width) return;
      const b = abs(r);
      const vb = svg.viewBox?.baseVal?.width ? svg.viewBox.baseVal : { x: 0, y: 0, width: r.width, height: r.height };
      const color = win.getComputedStyle(svg).color;
      const cs = win.getComputedStyle(svg);
      const clone = svg.cloneNode(true);
      let inner = clone.innerHTML.replace(/currentColor/g, color);
      const rot = cs.transform && cs.transform !== 'none' ? cs.transform : '';
      let t = `translate(${b.x} ${b.y}) scale(${r.width / vb.width} ${r.height / vb.height}) translate(${-vb.x} ${-vb.y})`;
      if (rot.startsWith('matrix(-1, 0, 0, -1')) t = `translate(${b.x + b.w} ${b.y + b.h}) rotate(180) scale(${r.width / vb.width} ${r.height / vb.height}) translate(${-vb.x} ${-vb.y})`;
      const fill = svg.getAttribute('fill');
      out.push(`<g id="Ikon" transform="${t}"${fill ? ` fill="${fill}"` : ''}>${inner}</g>`);
    }

    async function visit(el) {
      for (const c of [...el.childNodes]) {
        if (c.nodeType === 3) { if (c.textContent.trim()) textNode(c); continue; }
        if (c.nodeType !== 1) continue;
        const tag = c.tagName.toLowerCase();
        if (['script', 'style', 'template', 'noscript'].includes(tag)) continue;
        const cs = win.getComputedStyle(c);
        if (tag === 'dialog') {
          if (!c.open) continue;
          out.push(`<rect id="Latar dialog" x="${sx}" y="${sy}" width="${W}" height="${win.innerHeight}" fill="rgba(16, 39, 64, 0.45)"/>`);
        }
        if (hiddenBox(c, cs)) continue;
        if (tag === 'svg') { inlineSvg(c); continue; }
        if (tag === 'img') { await image(c); continue; }
        shape(c, cs);
        if (tag === 'input' && c.type === 'checkbox') { checkbox(c); continue; }
        if (['input', 'select', 'textarea'].includes(tag)) { formField(c, cs); continue; }
        await visit(c);
      }
    }

    // dialog terbuka digambar terakhir (paling atas)
    const dialogs = [...doc.querySelectorAll('dialog[open]')];
    dialogs.forEach((d) => d.setAttribute('data-later', '1'));
    await visit(doc.body);
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">\n<title>${esc(title)}</title>\n${out.join('\n')}\n</svg>`;
  };
}());
