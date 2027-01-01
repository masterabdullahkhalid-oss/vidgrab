/* Google ads. Nothing is visible until Google has really filled a place; not loaded at all where the law
   asks for consent first (EEA, UK, Switzerland), nor when the country is unknown. */
(async () => {
  const places = [...document.querySelectorAll('.ad')];
  if (!places.length) return;
  const ask = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH GP GF MQ RE YT MF AX GI'.split(' ');
  let land = '';
  try { land = (/^loc=([A-Z]{2})$/m.exec(await (await fetch('/cdn-cgi/trace')).text()) || [])[1]; } catch (e) {}
  if (!land || land === 'XX' || land === 'T1' || ask.includes(land)) return;
  if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }));
  const show = ad => {
    /* open it only while it is out of sight below, so that the text being read does not jump */
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) { io.disconnect(); ad.classList.add('full'); } });
    io.observe(ad);
  };
  places.forEach(ad => {
    const ins = ad.querySelector('ins');
    const see = new MutationObserver(() => {
      if (ins.dataset.adStatus === 'filled') { see.disconnect(); show(ad); }
    });
    see.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
  });
  const s = document.createElement('script');
  s.async = true; s.crossOrigin = 'anonymous';
  s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + places[0].querySelector('ins').dataset.adClient;
  document.head.append(s);
  places.forEach(() => (window.adsbygoogle = window.adsbygoogle || []).push({}));
})();
