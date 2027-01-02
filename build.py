"""Builds the static VidGrab web pages, one per language. Run: python build.py"""
import base64
import hashlib
import html
import json
import re
import sys
from datetime import date
from pathlib import Path

from extra import N, ROMAN
from guides import GUIDES
from versus import VS
from guides2 import GUIDES2, READS2
from guides3 import GUIDES3
from guides5 import GUIDES5, READS5
from report_words import REPORT
from more_words import MORE, GUIDES4
from caption_words import CAPS
from speech_words import SPEECH
from notice_words import NOTICE
from app_words import APPS, FIRST, OURS
from hero_words import HERO
from ads_words import AD_WORDS
from newtools import NEW as TOOLS_NEW
from more import NEW, ORDER, P, X
from score import S
from story import STORY
from words import WORDS
from langs4 import BY5, NEW5, PHOTOS5, VS5
from langs import BY2, LEAD, NEW2, PHOTOS2, SEARCHED
import apps_words
import apps_art
apps_words.ART |= apps_art.ART
import share_words
import mytiktok_words
import studio_words
from langs2 import BY3, NEW3, PHOTOS3
from langs3 import BY4, NEW4, PHOTOS4

ROOT = Path(__file__).resolve().parent
BASE = 'https://vidgrabweb.com/'
# The referrer tag lets Play Console count installs that came from this page.
APP_PLAY = 'https://play.google.com/store/apps/details?id=com.kmtech.vidgrab&referrer=utm_source%3Dvidgrab_web%26utm_medium%3D'
SITE = 'https://masterabdullahkhalid-oss.github.io/kmtech-apps-site/'
MAIL = 'masterabdullahkhalid@gmail.com'
# Where Khalid Mustafa Tech posts. TikTok is left out on purpose: VidGrab is not promoted on TikTok.
SOCIAL = {'YouTube': 'https://www.youtube.com/@KhalidMustafaTech', 'Instagram': 'https://www.instagram.com/khalidmustafatech/', 'Facebook': 'https://www.facebook.com/profile.php?id=61598402515198', 'Pinterest': 'https://www.pinterest.com/masterabdullahkhalid/', 'Threads': 'https://www.threads.com/@khalidmustafatech', 'GitHub': 'https://github.com/masterabdullahkhalid-oss'}
EVERYWHERE = {**SOCIAL, 'TikTok': 'https://www.tiktok.com/@khalidmustafatech'}  # TikTok only on the apps page, never on the tool pages
FOLLOW = ' &middot; '.join(f'<a href="{u}" rel="me noopener" target="_blank">{n}</a>' for n, u in SOCIAL.items())
V = 58
# Google ads. Off: only a small tag that lets Google check the site; no ad code, no cookies, nothing shown.
# On (only with the owner's yes): two places far below the save buttons, invisible until Google has filled them. ads.js
# loads nothing in the EEA, the UK and Switzerland until Google's consent message exists.
# The owner's rule: an ad must never annoy a visitor. So no pop-up, full-screen, sticky or sound ads, nothing beside the
# tool, and no ads at all on Viral Score, the guides and the privacy page. Keep Auto ads off in AdSense.
# SLOTS: middle and end of the page. The third unit (3161491430, after the result) is too close to Save and not used.
# "python build.py ads <folder>" writes a trial copy elsewhere.
ADS = True
SLOTS = ('6757121519', '7069092644')
if sys.argv[1:2] == ['ads']:
    ADS = True
ADS_TAG = '<meta name="google-adsense-account" content="ca-pub-7539702293068899">\n'
TODAY = date.today().isoformat()
DATES = ROOT / 'page_dates.json'  # for each page: a fingerprint of what a visitor reads, and the day it last changed
SEEN = json.loads(DATES.read_text(encoding='utf-8')) if DATES.exists() else {}

KEYS = 'loading queued video hd sound photo saving saved open retry max err_none err_fail err_net err_busy err_save err_paste cover all photos'.split()
KEYS2 = 'copy copied cut from to listen savecut recent clear phone scan theme'.split()
KEYS3 = 'score sharescore savepic rate beat friend views likes comments shares levels vs nostory'.split()
KEYS5 = 'rp rpv rpviews rpavg rprate rpbest rplow rpday rphour rplen rptags rpcopy wframe'.split()
KEYS6 = 'wcapstyle sclassic syellow sbox wcaplang worig wneedchrome'.split()
KEYS7 = 'wspoken wreader wfast wbetter wwifi wshort wexact wdown wsaveapp wtryall'.split()
KEYS4 = 'words wload wlisten wnone wsrt wtxt wfilm wtr wtrto wtrget wtrweb wstatus wlen wpart wzip wgif wgifsave wsticker'.split()
# Shown on iPhone and iPad after a save: opens the share sheet, where Save Video puts the file in Photos.
PHOTOS = {'en': 'Save to Photos', 'id': 'Simpan ke Foto', 'ms': 'Simpan ke Foto', 'pt': 'Salvar em Fotos', 'es': 'Guardar en Fotos', 'fr': 'Enregistrer dans Photos', 'de': 'In Fotos sichern', 'tr': 'Fotoğraflar’a kaydet',
          'ar': 'حفظ في الصور', 'hi': 'फ़ोटो में सेव करें', 'bn': 'ফটোতে সেভ করুন', 'ur': 'تصاویر میں محفوظ کریں', 'fil': 'I-save sa Photos', 'th': 'บันทึกไปยังรูปภาพ', 'vi': 'Lưu vào Ảnh', 'ur-Latn': 'Photos mein save karein'}
BY = {'en': 'Made by', 'id': 'Dibuat oleh', 'ms': 'Dibuat oleh', 'pt': 'Feito por', 'es': 'Hecho por', 'fr': 'Créé par', 'de': 'Entwickelt von', 'tr': 'Hazırlayan', 'ar': 'من تطوير', 'hi': 'निर्माता', 'bn': 'তৈরি করেছে', 'ur': 'تیار کردہ', 'fil': 'Gawa ng', 'th': 'พัฒนาโดย', 'vi': 'Phát triển bởi', 'ur-Latn': 'Banane wale'}
ICON = {'story': 'M12 8.500v7M8.500 12h7M12 3a9 9 0 1 1-6.400 2.600', 'paste': 'M9 4h6v3H9zM15 5h3v15H6V5h3', 'go': 'M12 4v11m-5-5 5 5 5-5M5 20h14', 'tell': 'M4 13v7h16v-7M12 3v12M8 7l4-4 4 4',
        'video': 'M4 6h11v12H4zM15 10l5-3v10l-5-3', 'sound': 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z', 'photo': 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9h.01', 'ring': 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
        'clear': 'M6 6l12 12M18 6 6 18', 'grid': 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', 'sun': 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4', 'moon': 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z', 'globe': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
        'check': 'M5 12.5l4.5 4.5L19 7.5', 'heart': 'M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z', 'play': 'M7 4.5v15l12-7.5z', 'shield': 'M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6zM8.500 12l2.500 2.500 4.500-5', 'copy': 'M9 9h11v11H9zM5 15H4V4h11v1', 'list': 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', 'phone': 'M7 3h10v18H7zM11 18h2',
        'score': 'M12 3c1 4 6 5.500 6 11a6 6 0 0 1-12 0c0-2.500 1.500-4 2.500-5.500.5 1.500 1 2 2 2.500C10 8 10.500 5.500 12 3z'}
# Grabby, who sits on the link box, and the phone beside the heading on wide screens.
PAL = '''<svg class="pal" viewBox="0 0 120 104" aria-hidden="true"><g class="hop"><path class="arm l" d="M24 66C10 62 8 50 12 42"/><path class="arm r" d="M96 66c14-4 16-16 12-24"/><path class="body" d="M60 12c5 0 9 3 12 7l22 36c9 15 0 35-18 35H44C26 90 17 70 26 55l22-36c3-4 7-7 12-7z"/><ellipse class="cheek" cx="38" cy="69" rx="6" ry="4"/><ellipse class="cheek" cx="82" cy="69" rx="6" ry="4"/><g class="eyes"><circle cx="47" cy="56" r="9"/><circle cx="73" cy="56" r="9"/><g class="pupils"><circle cx="48" cy="57" r="4.600"/><circle cx="74" cy="57" r="4.600"/></g></g><path class="grin" d="M50 71q10 10 20 0"/><path class="laugh" d="M48 69h24q-2 14-12 14T48 69z"/></g><path class="feet" d="M44 90v8M76 90v8"/></svg>'''
PHONE = '''<svg class="phone" viewBox="0 0 330 430" aria-hidden="true"><g transform="rotate(5 165 210)"><rect class="case" x="66" y="16" width="204" height="396" rx="34"/><clipPath id="scr"><rect x="76" y="26" width="184" height="376" rx="25"/></clipPath><g clip-path="url(#scr)"><path fill="#ff5d7d" d="M70 20h200v390H70z"/><circle class="sun1" cx="168" cy="196" r="62" fill="#ffd43f"/><path fill="#7a2bd0" d="M70 250q50-56 100-10t100-24v190H70z"/><path fill="#2a1466" d="M70 306q60-46 110-8t90-14v130H70z"/><g class="dance"><circle cx="164" cy="236" r="20" fill="#fff"/><path d="M164 258v52M164 270l-32-24M164 270l34-30M164 310l-20 42M164 310l24 40" stroke="#fff" stroke-width="15" stroke-linecap="round" fill="none"/></g><g fill="#fff"><path class="beat" transform="translate(222 252)" d="M12 21S2 14.500 2 8a5.500 5.500 0 0 1 10-3 5.500 5.500 0 0 1 10 3c0 6.500-10 13-10 13z"/><path transform="translate(224 296)" d="M2 3h18v13H10l-5 5v-5H2z"/><path d="M92 368h92v8H92zM92 383h62v8H92z" opacity=".9"/></g></g></g><g class="tag t1"><rect x="14" y="70" width="98" height="46" rx="15" fill="#fff"/><text x="63" y="101">MP4</text></g><g class="tag t2"><rect x="224" y="118" width="98" height="46" rx="15" fill="#14121f"/><text x="273" y="149" fill="#fff">MP3</text></g><g class="tag t3"><rect x="4" y="286" width="84" height="46" rx="15" fill="#e5134a"/><text x="46" y="317" fill="#fff">HD</text></g></svg>'''
DEV = ['<svg viewBox="23 0 96 64" aria-hidden="true"><rect x="33" y="3" width="30" height="58" rx="7"/><path class="fall" d="M48 18v18m-7-7 7 7 7-7"/><path d="M42 50h12"/></svg>',
       '<svg viewBox="0 0 96 64" aria-hidden="true"><rect x="10" y="7" width="40" height="52" rx="7"/><rect x="60" y="19" width="22" height="40" rx="6"/><path class="fall" d="M30 20v16m-6-6 6 6 6-6"/></svg>',
       '<svg viewBox="0 0 96 64" aria-hidden="true"><rect x="18" y="6" width="60" height="40" rx="6"/><path d="M8 56h80"/><path class="fall" d="M48 15v16m-7-7 7 7 7-7"/></svg>']
icon = lambda k, c='': f'<svg viewBox="0 0 24 24" aria-hidden="true"{c and f' class="{c}"'}><path d="{ICON[k]}"/></svg>'
L = {
 'en': dict(name='English', tip='Use VidGrab in English',
  title='VidGrab Web: save public TikTok videos in your browser', desc='Paste a public TikTok link and save the video, its sound or its photos. Free, no account, nothing to install. Up to 100 links at once.',
  h1='Save a public TikTok video', sub='Paste the link, pick video or sound, and the file goes to your device. No account and nothing to install.',
  label='TikTok link', ph='https://www.tiktok.com/@name/video/…', paste='Paste', go='Find video', rights='Save only your own videos or ones you have permission to keep.', saveall='Save all',
  ui=['Finding the video…', 'Waiting', 'Video', 'Video, HD file', 'Sound', 'Photo', 'Saving…', 'Saved. Look in your Downloads folder.', 'Open the file', 'Try again', 'Only the first 100 links were used.', 'No TikTok link found. Copy the link in TikTok and paste it here.', 'This video could not be found. It may be private, deleted or blocked in your region.', 'No connection to the download service. Check your internet and try again.', 'The download service is busy. Wait a minute and try again.', 'The file could not be saved here. Use the "Open the file" link.', 'The browser did not allow pasting. Paste the link in the box yourself.'],
  how='How it works', steps=['In TikTok, open the video, tap Share, then Copy link.', 'Paste the link here. For several videos, paste all the links together.', 'Choose Video or Sound. The file is saved in your Downloads folder.'],
  know_h='Good to know', know=['Private and deleted videos cannot be saved.', 'The quality is whatever the source offers. The size is shown on each button.', 'Your link and IP address go to TikWM, the service that finds the file, and the file comes from TikTok’s servers. We have no server of our own and keep nothing.', 'VidGrab is independent and is not made or approved by TikTok.'],
  faq_h='Questions', faq=[('Is it free?', 'Yes. There is no charge and no account.'), ('Where is my file?', 'In your browser’s Downloads folder. On iPhone, open the Files app and look in Downloads.'), ('Can I share to it from TikTok?', 'On Android, open this page in Chrome and choose Add to Home screen. VidGrab then appears in the Share menu.')],
  app_h='VidGrab for Android', app_p='Keeps a queue and saves straight to your gallery.', app_b='Get it on Google Play', privacy='Privacy'),
 'id': dict(name='Bahasa Indonesia', tip='Gunakan VidGrab dalam Bahasa Indonesia',
  title='VidGrab Web: simpan video TikTok publik di browser', desc='Tempel tautan TikTok publik dan simpan video, suara, atau fotonya. Gratis, tanpa akun, tanpa instalasi. Hingga 100 tautan sekaligus.',
  h1='Simpan video TikTok publik', sub='Tempel tautan, pilih video atau suara, dan file tersimpan di perangkat Anda. Tanpa akun dan tanpa instalasi.',
  label='Tautan TikTok', ph='https://www.tiktok.com/@nama/video/…', paste='Tempel', go='Cari video', rights='Simpan hanya video milik sendiri atau yang sudah Anda dapatkan izinnya.', saveall='Simpan semua',
  ui=['Mencari video…', 'Menunggu', 'Video', 'Video, file HD', 'Suara', 'Foto', 'Menyimpan…', 'Tersimpan. Lihat di folder Download.', 'Buka file', 'Coba lagi', 'Hanya 100 tautan pertama yang diproses.', 'Tidak ada tautan TikTok. Salin tautan di TikTok lalu tempel di sini.', 'Video tidak ditemukan. Mungkin privat, sudah dihapus, atau diblokir di wilayah Anda.', 'Tidak terhubung ke layanan unduhan. Periksa internet Anda dan coba lagi.', 'Layanan unduhan sedang sibuk. Tunggu sebentar lalu coba lagi.', 'File tidak bisa disimpan di sini. Gunakan tautan "Buka file".', 'Browser tidak mengizinkan tempel otomatis. Tempel sendiri tautannya di kotak.'],
  how='Cara kerja', steps=['Di TikTok, buka video, ketuk Bagikan, lalu Salin tautan.', 'Tempel tautan di sini. Untuk beberapa video, tempel semua tautan sekaligus.', 'Pilih Video atau Suara. File tersimpan di folder Download.'],
  know_h='Perlu diketahui', know=['Video privat dan yang sudah dihapus tidak bisa disimpan.', 'Kualitas mengikuti file dari sumbernya. Ukurannya tertera di setiap tombol.', 'Tautan dan alamat IP Anda dikirim ke TikWM, layanan yang mencari file, dan file datang dari server TikTok. Kami tidak punya server sendiri dan tidak menyimpan apa pun.', 'VidGrab independen, tidak dibuat atau disetujui oleh TikTok.'],
  faq_h='Pertanyaan', faq=[('Apakah gratis?', 'Ya. Tanpa biaya dan tanpa akun.'), ('Di mana file saya?', 'Di folder Download browser. Di iPhone, buka aplikasi File lalu lihat Unduhan.'), ('Bisakah berbagi langsung dari TikTok?', 'Di Android, buka halaman ini di Chrome dan pilih Tambahkan ke layar Utama. VidGrab lalu muncul di menu Bagikan.')],
  app_h='VidGrab untuk Android', app_p='Punya antrean dan menyimpan langsung ke galeri.', app_b='Dapatkan di Google Play', privacy='Privasi'),
 'pt': dict(name='Português', tip='Use o VidGrab em português',
  title='VidGrab Web: salve vídeos públicos do TikTok no navegador', desc='Cole um link público do TikTok e salve o vídeo, o som ou as fotos. Grátis, sem conta e sem instalar nada. Até 100 links de uma vez.',
  h1='Salve um vídeo público do TikTok', sub='Cole o link, escolha vídeo ou som e o arquivo vai para o seu aparelho. Sem conta e sem instalar nada.',
  label='Link do TikTok', ph='https://www.tiktok.com/@nome/video/…', paste='Colar', go='Buscar vídeo', rights='Salve apenas vídeos seus ou que você tem permissão para guardar.', saveall='Salvar todos',
  ui=['Buscando o vídeo…', 'Aguardando', 'Vídeo', 'Vídeo, arquivo HD', 'Som', 'Foto', 'Salvando…', 'Salvo. Veja na pasta Downloads.', 'Abrir o arquivo', 'Tentar de novo', 'Só os primeiros 100 links foram usados.', 'Nenhum link do TikTok encontrado. Copie o link no TikTok e cole aqui.', 'Não foi possível encontrar este vídeo. Ele pode ser privado, ter sido excluído ou estar bloqueado na sua região.', 'Sem conexão com o serviço de download. Verifique a internet e tente de novo.', 'O serviço de download está ocupado. Espere um minuto e tente de novo.', 'Não foi possível salvar o arquivo aqui. Use o link "Abrir o arquivo".', 'O navegador não permitiu colar. Cole o link na caixa manualmente.'],
  how='Como funciona', steps=['No TikTok, abra o vídeo, toque em Compartilhar e depois em Copiar link.', 'Cole o link aqui. Para vários vídeos, cole todos os links juntos.', 'Escolha Vídeo ou Som. O arquivo fica na pasta Downloads.'],
  know_h='Bom saber', know=['Vídeos privados ou excluídos não podem ser salvos.', 'A qualidade é a que a fonte oferece. O tamanho aparece em cada botão.', 'Seu link e endereço IP vão para o TikWM, o serviço que encontra o arquivo, e o arquivo vem dos servidores do TikTok. Não temos servidor próprio e não guardamos nada.', 'O VidGrab é independente, não criado nem aprovado pelo TikTok.'],
  faq_h='Perguntas', faq=[('É grátis?', 'Sim. Sem custo e sem conta.'), ('Onde está meu arquivo?', 'Na pasta Downloads do navegador. No iPhone, abra o app Arquivos e veja em Downloads.'), ('Posso compartilhar direto do TikTok?', 'No Android, abra esta página no Chrome e escolha Adicionar à tela inicial. O VidGrab aparece então no menu Compartilhar.')],
  app_h='VidGrab para Android', app_p='Tem fila de downloads e salva direto na galeria.', app_b='Baixar no Google Play', privacy='Privacidade'),
 'es': dict(name='Español', tip='Usa VidGrab en español',
  title='VidGrab Web: guarda videos públicos de TikTok en el navegador', desc='Pega un enlace público de TikTok y guarda el video, el sonido o las fotos. Gratis, sin cuenta y sin instalar nada. Hasta 100 enlaces a la vez.',
  h1='Guarda un video público de TikTok', sub='Pega el enlace, elige video o sonido y el archivo va a tu dispositivo. Sin cuenta y sin instalar nada.',
  label='Enlace de TikTok', ph='https://www.tiktok.com/@nombre/video/…', paste='Pegar', go='Buscar video', rights='Guarda solo tus videos o los que tengas permiso para conservar.', saveall='Guardar todos',
  ui=['Buscando el video…', 'En espera', 'Video', 'Video, archivo HD', 'Sonido', 'Foto', 'Guardando…', 'Guardado. Míralo en la carpeta Descargas.', 'Abrir el archivo', 'Reintentar', 'Solo se usaron los primeros 100 enlaces.', 'No hay ningún enlace de TikTok. Copia el enlace en TikTok y pégalo aquí.', 'No se pudo encontrar este video. Puede ser privado, estar eliminado o bloqueado en tu región.', 'Sin conexión con el servicio de descarga. Revisa tu internet e inténtalo de nuevo.', 'El servicio de descarga está ocupado. Espera un minuto e inténtalo de nuevo.', 'No se pudo guardar el archivo aquí. Usa el enlace "Abrir el archivo".', 'El navegador no permitió pegar. Pega el enlace en el cuadro manualmente.'],
  how='Cómo funciona', steps=['En TikTok, abre el video, toca Compartir y luego Copiar enlace.', 'Pega el enlace aquí. Para varios videos, pega todos los enlaces juntos.', 'Elige Video o Sonido. El archivo queda en la carpeta Descargas.'],
  know_h='Conviene saber', know=['Los videos privados o eliminados no se pueden guardar.', 'La calidad es la que ofrece la fuente. El tamaño aparece en cada botón.', 'Tu enlace y tu dirección IP van a TikWM, el servicio que encuentra el archivo, y el archivo llega de los servidores de TikTok. No tenemos servidor propio y no guardamos nada.', 'VidGrab es independiente, no creado ni aprobado por TikTok.'],
  faq_h='Preguntas', faq=[('¿Es gratis?', 'Sí. Sin costo y sin cuenta.'), ('¿Dónde está mi archivo?', 'En la carpeta Descargas del navegador. En iPhone, abre la app Archivos y mira en Descargas.'), ('¿Puedo compartir desde TikTok?', 'En Android, abre esta página en Chrome y elige Agregar a la pantalla principal. VidGrab aparecerá en el menú Compartir.')],
  app_h='VidGrab para Android', app_p='Tiene cola de descargas y guarda directo en la galería.', app_b='Descargar en Google Play', privacy='Privacidad'),
 'ar': dict(name='العربية', tip='استخدم VidGrab بالعربية',
  title='VidGrab Web: حفظ فيديوهات تيك توك العامة من المتصفح', desc='الصق رابطًا عامًا من تيك توك واحفظ الفيديو أو الصوت أو الصور. مجاني، دون حساب ودون تثبيت. حتى 100 رابط دفعة واحدة.',
  h1='احفظ فيديو عامًا من تيك توك', sub='الصق الرابط، واختر الفيديو أو الصوت، وسيُحفظ الملف على جهازك. دون حساب ودون تثبيت.',
  label='رابط تيك توك', ph='https://www.tiktok.com/@name/video/…', paste='لصق', go='ابحث عن الفيديو', rights='احفظ فقط فيديوهاتك أو ما لديك إذن بحفظه.', saveall='حفظ الكل',
  ui=['جارٍ البحث عن الفيديو…', 'في الانتظار', 'فيديو', 'فيديو، ملف HD', 'صوت', 'صورة', 'جارٍ الحفظ…', 'تم الحفظ. ستجده في مجلد التنزيلات.', 'فتح الملف', 'حاول مجددًا', 'استُخدمت أول 100 رابط فقط.', 'لا يوجد رابط تيك توك. انسخ الرابط من تيك توك والصقه هنا.', 'تعذر العثور على هذا الفيديو. قد يكون خاصًا أو محذوفًا أو محجوبًا في منطقتك.', 'لا يوجد اتصال بخدمة التنزيل. تحقق من الإنترنت وحاول مجددًا.', 'خدمة التنزيل مشغولة. انتظر دقيقة وحاول مجددًا.', 'تعذر حفظ الملف هنا. استخدم رابط "فتح الملف".', 'لم يسمح المتصفح باللصق. الصق الرابط في المربع بنفسك.'],
  how='طريقة العمل', steps=['في تيك توك، افتح الفيديو واضغط مشاركة ثم نسخ الرابط.', 'الصق الرابط هنا. لعدة فيديوهات، الصق كل الروابط معًا.', 'اختر الفيديو أو الصوت. يُحفظ الملف في مجلد التنزيلات.'],
  know_h='معلومات مهمة', know=['لا يمكن حفظ الفيديوهات الخاصة أو المحذوفة.', 'الجودة هي ما يوفره المصدر، والحجم مكتوب على كل زر.', 'يُرسل رابطك وعنوان IP إلى TikWM، وهي الخدمة التي تعثر على الملف، ويأتي الملف من خوادم تيك توك. ليس لدينا خادم خاص ولا نحتفظ بأي شيء.', 'VidGrab مستقل، لم تصنعه تيك توك ولم تعتمده.'],
  faq_h='أسئلة شائعة', faq=[('هل هو مجاني؟', 'نعم. دون رسوم ودون حساب.'), ('أين ملفي؟', 'في مجلد التنزيلات في المتصفح. على iPhone، افتح تطبيق الملفات وانظر في التنزيلات.'), ('هل يمكن المشاركة إليه من تيك توك؟', 'على أندرويد، افتح هذه الصفحة في Chrome واختر الإضافة إلى الشاشة الرئيسية. سيظهر VidGrab بعدها في قائمة المشاركة.')],
  app_h='VidGrab لأندرويد', app_p='فيه قائمة انتظار ويحفظ مباشرة في معرض الصور.', app_b='احصل عليه من Google Play', privacy='الخصوصية'),
 'hi': dict(name='हिन्दी', tip='VidGrab को हिन्दी में इस्तेमाल करें',
  title='VidGrab Web: ब्राउज़र में सार्वजनिक TikTok वीडियो सेव करें', desc='सार्वजनिक TikTok लिंक पेस्ट करें और वीडियो, आवाज़ या फ़ोटो सेव करें। मुफ़्त, बिना अकाउंट, बिना इंस्टॉल। एक साथ 100 लिंक तक।',
  h1='सार्वजनिक TikTok वीडियो सेव करें', sub='लिंक पेस्ट करें, वीडियो या आवाज़ चुनें और फ़ाइल आपके डिवाइस में सेव हो जाएगी। न अकाउंट, न इंस्टॉल।',
  label='TikTok लिंक', ph='https://www.tiktok.com/@name/video/…', paste='पेस्ट करें', go='वीडियो ढूँढें', rights='केवल अपने वीडियो या वे वीडियो सेव करें जिनकी आपके पास अनुमति है।', saveall='सभी सेव करें',
  ui=['वीडियो ढूँढा जा रहा है…', 'इंतज़ार में', 'वीडियो', 'वीडियो, HD फ़ाइल', 'आवाज़', 'फ़ोटो', 'सेव हो रहा है…', 'सेव हो गया। Downloads फ़ोल्डर में देखें।', 'फ़ाइल खोलें', 'फिर कोशिश करें', 'केवल पहले 100 लिंक लिए गए।', 'कोई TikTok लिंक नहीं मिला। TikTok में लिंक कॉपी करके यहाँ पेस्ट करें।', 'यह वीडियो नहीं मिला। यह निजी, हटाया गया या आपके क्षेत्र में बंद हो सकता है।', 'डाउनलोड सेवा से संपर्क नहीं हुआ। इंटरनेट जाँचें और फिर कोशिश करें।', 'डाउनलोड सेवा व्यस्त है। एक मिनट रुककर फिर कोशिश करें।', 'फ़ाइल यहाँ सेव नहीं हो सकी। "फ़ाइल खोलें" लिंक का इस्तेमाल करें।', 'ब्राउज़र ने पेस्ट की अनुमति नहीं दी। लिंक खुद बॉक्स में पेस्ट करें।'],
  how='यह कैसे काम करता है', steps=['TikTok में वीडियो खोलें, शेयर पर टैप करें, फिर लिंक कॉपी करें।', 'लिंक यहाँ पेस्ट करें। कई वीडियो के लिए सभी लिंक एक साथ पेस्ट करें।', 'वीडियो या आवाज़ चुनें। फ़ाइल Downloads फ़ोल्डर में सेव होती है।'],
  know_h='ध्यान दें', know=['निजी और हटाए गए वीडियो सेव नहीं हो सकते।', 'क्वालिटी वही है जो स्रोत देता है। साइज़ हर बटन पर लिखा है।', 'आपका लिंक और IP पता TikWM को जाता है, जो फ़ाइल ढूँढता है, और फ़ाइल TikTok के सर्वर से आती है। हमारा अपना कोई सर्वर नहीं है और हम कुछ नहीं रखते।', 'VidGrab स्वतंत्र है, इसे TikTok ने न बनाया है और न मंज़ूरी दी है।'],
  faq_h='सवाल', faq=[('क्या यह मुफ़्त है?', 'हाँ। न कोई शुल्क, न अकाउंट।'), ('मेरी फ़ाइल कहाँ है?', 'ब्राउज़र के Downloads फ़ोल्डर में। iPhone पर Files ऐप खोलें और Downloads देखें।'), ('क्या TikTok से सीधे शेयर कर सकते हैं?', 'Android पर यह पेज Chrome में खोलें और Add to Home screen चुनें। फिर VidGrab शेयर मेनू में दिखेगा।')],
  app_h='Android के लिए VidGrab', app_p='इसमें कतार है और फ़ाइल सीधे गैलरी में सेव होती है।', app_b='Google Play से लें', privacy='गोपनीयता'),
 'fil': dict(name='Filipino', tip='Gamitin ang VidGrab sa Filipino',
  title='VidGrab Web: i-save ang pampublikong TikTok video sa browser', desc='I-paste ang pampublikong TikTok link at i-save ang video, tunog, o mga larawan. Libre, walang account, walang ini-install. Hanggang 100 link nang sabay.',
  h1='Mag-save ng pampublikong TikTok video', sub='I-paste ang link, piliin ang video o tunog, at mapupunta ang file sa device mo. Walang account at walang ini-install.',
  label='TikTok link', ph='https://www.tiktok.com/@name/video/…', paste='I-paste', go='Hanapin ang video', rights='I-save lang ang sarili mong video o ang may pahintulot kang itago.', saveall='I-save lahat',
  ui=['Hinahanap ang video…', 'Naghihintay', 'Video', 'Video, HD file', 'Tunog', 'Larawan', 'Sine-save…', 'Na-save na. Tingnan sa Downloads folder.', 'Buksan ang file', 'Subukan ulit', 'Unang 100 link lang ang ginamit.', 'Walang nakitang TikTok link. Kopyahin ang link sa TikTok at i-paste dito.', 'Hindi mahanap ang video. Baka pribado, binura, o naka-block sa lugar mo.', 'Walang koneksyon sa download service. Tingnan ang internet at subukan ulit.', 'Abala ang download service. Maghintay ng isang minuto at subukan ulit.', 'Hindi ma-save ang file dito. Gamitin ang link na "Buksan ang file".', 'Hindi pinayagan ng browser ang pag-paste. Ikaw mismo ang mag-paste ng link sa kahon.'],
  how='Paano ito gumagana', steps=['Sa TikTok, buksan ang video, i-tap ang Share, tapos ang Copy link.', 'I-paste ang link dito. Para sa maraming video, i-paste nang sabay ang lahat ng link.', 'Piliin ang Video o Tunog. Mase-save ang file sa Downloads folder.'],
  know_h='Dapat malaman', know=['Hindi mase-save ang mga pribado at binurang video.', 'Ang kalidad ay kung ano ang ibinibigay ng pinagmulan. Nasa bawat button ang laki ng file.', 'Pupunta ang link at IP address mo sa TikWM, ang serbisyong naghahanap ng file, at galing ang file sa mga server ng TikTok. Wala kaming sariling server at wala kaming itinatago.', 'Independiyente ang VidGrab, hindi gawa o aprubado ng TikTok.'],
  faq_h='Mga tanong', faq=[('Libre ba ito?', 'Oo. Walang bayad at walang account.'), ('Nasaan ang file ko?', 'Sa Downloads folder ng browser. Sa iPhone, buksan ang Files app at tingnan ang Downloads.'), ('Puwede bang mag-share mula sa TikTok?', 'Sa Android, buksan ang pahinang ito sa Chrome at piliin ang Add to Home screen. Lalabas ang VidGrab sa Share menu.')],
  app_h='VidGrab para sa Android', app_p='May pila at diretso sa gallery ang pag-save.', app_b='Kunin sa Google Play', privacy='Privacy'),
}

L.update(NEW)
L = {k: {**L[k], **X[k], **P[k], **N[k]} for k in ORDER} | {'ur-Latn': {**ROMAN, **N['ur-Latn']}}
for _k in L:
    L[_k]['s'] = S[_k]
L |= NEW2 | NEW3 | NEW4 | NEW5
PHOTOS |= PHOTOS2 | PHOTOS3 | PHOTOS4 | PHOTOS5
BY |= BY2 | BY3 | BY4 | BY5
VS |= VS5
GUIDES += GUIDES2 + GUIDES3 + GUIDES4 + GUIDES5
for _k, (_t, _h) in SEARCHED.items():
    L[_k]['t'] = (_t, L[_k]['t'][1])
    L[_k]['h'] = _h or L[_k]['h']
for _k, _s in LEAD.items():
    L[_k]['sub'] = _s
TOOLS = {'': 'video', 'mp3/': 'sound', 'photo/': 'photo', 'story/': 'story', 'ringtone/': 'ring', 'viral-score/': 'score'}  # folder: what the page puts first
APP_PAGES = {'id', 'pt', 'es', 'ar', 'hi', 'fil'}  # languages the app's own page exists in
RTL = {'ar', 'ur'}

e = html.escape
# Runs before the first paint, so a visitor who chose light or dark never sees the other one flash by.
THEME_JS = ("(function(d){try{var t=localStorage.vgTheme}catch(e){}if(!t&&matchMedia('(prefers-color-scheme:dark)').matches)t='dark';if(t)d.dataset.theme=t;"
            "document.addEventListener('click',function(e){if(!e.target.closest('#theme'))return;"
            "var k=d.dataset.theme=='dark';d.dataset.theme=k?'light':'dark';"
            "try{localStorage.vgTheme=d.dataset.theme}catch(e){}})})(document.documentElement)")
CSP = "default-src 'none'; script-src 'self' https://gc.zgo.at 'wasm-unsafe-eval' 'sha256-" + base64.b64encode(hashlib.sha256(THEME_JS.encode()).digest()).decode() + "'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; media-src https: blob:; connect-src 'self' https:; manifest-src 'self'; worker-src 'self' blob:; frame-src https://www.tiktok.com; base-uri 'none'; form-action 'self'"
# Google's ad code comes from many addresses and writes scripts into the page, so a page with ads needs this wider rule.
CSP_ADS = "default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https: blob:; style-src 'self' 'unsafe-inline' https:; font-src https: data:; img-src 'self' https: data: blob:; media-src https: blob:; connect-src 'self' https:; manifest-src 'self'; worker-src 'self' blob:; frame-src https:; object-src 'none'; base-uri 'none'; form-action 'self' https:"
CSS = re.sub(r'\s*([{};,>])\s*', r'\1', re.sub(r'/\*.*?\*/|\n', '', ((ROOT / 'style.css').read_text('utf-8') + (ROOT / 'motion.css').read_text('utf-8')))).replace(';}', '}')
AD_CSS = '.ad{height:0;margin:0;overflow:hidden;visibility:hidden;text-align:center}.ad.full{height:auto;margin:60px 0;visibility:visible}.ad small{display:block;margin-bottom:6px;font-size:12.5px;color:var(--muted)}.ad ins{display:block;width:100%}'
js = lambda d: json.dumps(d, ensure_ascii=False).replace('<', '\\u003c')
folder = lambda c: {'en': '', 'ur-Latn': 'roman-urdu/', 'zh-Hant': 'zh-tw/'}.get(c, c + '/')


SKY = {'sound': '#ffd43f', 'photo': '#ff9fc2', 'ring': '#b8a8ff', 'story': '#a9e34b', 'score': '#ff8562'}  # each tool has its own colour, as in style.css


def head(lang, title, desc, url, root, extra='', mode='', ads=False):
    ads = ads and ADS
    policy = f'<meta http-equiv="Content-Security-Policy" content="{CSP_ADS if ads else CSP}">'
    card = f'{BASE}og/{"score-" if mode == "score" else ""}{lang}.jpg?v={V}'
    return f'''<!doctype html>
<html lang="{lang}"{' dir="rtl"' if lang in RTL else ''} data-root="{root}"{mode and f' data-mode="{mode}"'}><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="msvalidate.01" content="8CBF3AB4AC178514830A93F70D5C8D4F">
{policy}
{ADS_TAG}<title>{e(title)}</title><meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">{extra}
<script>{THEME_JS}</script>
<meta name="theme-color" content="{SKY.get(mode, "#2fe3d5")}"><meta name="referrer" content="no-referrer">
<link rel="icon" href="{root}icon-192.png"><link rel="apple-touch-icon" href="{root}icon-192.png"><link rel="manifest" href="{root}manifest.webmanifest">
<meta property="og:type" content="website"><meta property="og:site_name" content="VidGrab"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{card}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<style>{CSS}{AD_CSS if ads else ''}</style>'''


def ad(c, n, end):
    if not ADS or end == 'viral-score/':
        return ''
    word = e(AD_WORDS[c][0])
    return f'''<aside class="ad" aria-label="{word}"><small>{word}</small><ins class="adsbygoogle" data-ad-client="ca-pub-7539702293068899" data-ad-slot="{SLOTS[n]}" data-ad-format="auto" data-full-width-responsive="true"></ins></aside>
'''


def first(s):
    """The first sentence only: the top of the home page stays short, so the link box is on the first screen."""
    return re.match(r'.*?(?:\. |[।۔。]|MP3 (?=ฟรี)|$)', s).group().strip()


STORE = '<svg class="store" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2.500 14 12 4 21.500z" fill="#00a8e8"/><path d="M4 2.500 17.500 9 14 12z" fill="#00c76a"/><path d="M4 21.500 17.500 15 14 12z" fill="#f0384a"/><path d="M17.500 9 22 12l-4.500 3L14 12z" fill="#ffc400"/></svg>'


def banner(c, root):
    """Our own app. On a phone it stands right above the link box, on a computer under the picture on the right.
    GoatCounter counts a tap by the data- attribute."""
    line, install, free = HERO[c]
    return f'<a class="getapp" href="{e(APP_PLAY)}hero" target="_blank" rel="noopener" data-goatcounter-click="app-tap-hero-vidgrab"><span class="ico"><img src="{root}icon-192.webp" alt="" width="84" height="84"><i>{e(free)}</i></span><span class="what"><b><bdi>VidGrab App</bdi></b><small>{e(line)}</small></span><strong>{STORE}{e(install)}</strong></a>'


APPS_PAGE = json.loads((ROOT / 'apps_data.json').read_text('utf-8'))
apps_home = lambda c: (folder(c) if c in apps_words.W else '') + 'apps/'


def gift(c, root, saved=False):
    """Grabby and some of our apps: the way to the page with all of them."""
    more, line, button = apps_words.LINK[c]
    line = line if saved else f'{more}: Khalid Mustafa Tech'
    pics = ''.join(f'<img src="{root}apps/i/{p}.webp" alt="" width="44" height="44" loading="lazy">' for p in ('com.ledgerx360', 'com.kmtech.watersort', 'com.km.videosplitter360', 'com.kmtech.keeplock'))
    return f'<a class="gift" href="{root}{apps_home(c)}" data-goatcounter-click="to-apps"><span class="jug">{pics}{PAL}</span><span><b>{{line}}</b><em>{e(button)}</em></span></a>'.replace('{line}', e(line))


SENDTO = (('whatsapp', 'WhatsApp', '<path d="M12 3a9 9 0 0 0-7.7 13.600L3 21l4.500-1.200A9 9 0 1 0 12 3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 7.500c-.9.3-1.400 1.200-1.100 2.400.6 2.600 3.600 5.600 6.200 6.200 1.200.3 2.100-.2 2.400-1.100l.1-.8-2.300-1.100-1 1.100c-1.300-.6-2.400-1.700-3-3l1.100-1L10.300 7.400z"/>'),
          ('telegram', 'Telegram', '<path d="M21 4 2.500 11.300l5.600 1.900L18 6.600l-7.600 8v5l3-3.200 4.300 3.100z"/>'),
          ('facebook', 'Facebook', '<path d="M14 8h3V4h-3c-3 0-5 2-5 5v2H6v4h3v7h4v-7h3l1-4h-4V9c0-.6.4-1 1-1z"/>'))


def friend(c, t):
    """After a save: send VidGrab to a friend. app.js gives the links their address."""
    links = ''.join(f'<a class="to {k}" data-to="{k}" target="_blank" rel="noopener"><i><svg viewBox="0 0 24 24" aria-hidden="true">{p}</svg></i>{n}</a>' for k, n, p in SENDTO)
    return f'<li class="friend"><div class="fly" aria-hidden="true">{PAL}<svg class="plane" viewBox="0 0 24 24"><path d="M21 4 2.500 11.300l5.600 1.900L18 6.600l-7.600 8v5l3-3.200 4.300 3.100z"/></svg></div><h2>{e(t["share"])}</h2><div class="sendto">{links}<button class="to copy" type="button"><i>{icon("copy")}</i><span>{e(share_words.COPY[c])}</span></button></div></li>'


def bar(c, home, root, app_page=''):
    """The top line of every page."""
    t = L[c]
    lang = f'<a class="top" href="#langs">{icon("globe")}{t["name"]}</a>' if app_page else ''
    app = f'<a class="top droid" href="{app_page}">{e(t["app_h"])}</a>' if app_page else ''
    return f'<header><div class="wrap"><a class="brand" href="{home}"><img src="{root}logo.webp" alt="" width="40" height="40">VidGrab</a><a class="top all" href="{root}{apps_home(c)}">{icon("grid")}<span>{e(apps_words.LINK[c][0])}</span><i aria-hidden="true">{sum(a["s"] == "live" for a in APPS_PAGE)}</i></a>{app}{lang}<button class="top" id="theme" type="button" aria-label="{e(t["u"][11])}">{icon("sun", "sun")}{icon("moon", "moon")}</button></div></header>'


def reads(c, root, skip=''):
    """Links to the how-to pages in this language."""
    return ''.join(f'<li><a href="{root}guide/{g[0]}/">{e(g[4])}<span>{e(g[3])}</span></a></li>' for g in GUIDES if g[1] == c and g[0] != skip)


def i18n(c):
    """Every word the tools say, in one language: the page of the tools and Studio both read it."""
    t = L[c]
    ui = t['ui'] + [t['cover'], t['all'], PHOTOS[c]]
    return dict(zip(KEYS + KEYS2 + KEYS3 + KEYS4 + KEYS5 + KEYS6 + KEYS7, ui + t['u'] + [t['s']['tab']] + t['s']['w'] + [t['s']['lv']] + [VS[c], STORY[c][8]] + WORDS[c] + REPORT[c] + MORE[c][1:] + CAPS[c] + SPEECH[c])) | {'err_fail': ui[KEYS.index('err_fail')] + ' ' + NOTICE[c][0], 'studio': studio_words.W.get(c, studio_words.W['en'])['h1'], 'studio_url': '/' + studio_home(c if c in studio_words.W else 'en')}


def page(c, end=''):
    t = dict(L[c])
    ui = t['ui'] + [t['cover'], t['all'], PHOTOS[c]]
    root = '../' * ((c != 'en') + bool(end)) or './'
    url = BASE + folder(c) + end
    (t['title'], t['desc']), (h1, hot) = t['t'], t['h']
    if end == 'mp3/':
        t['title'], h1, t['desc'], t['sub'], note = t['m']
        t['know'] = [note] + t['know']
    if end == 'photo/':
        t['title'], h1, t['desc'], t['sub'], note, step = t['p']
        t['know'] = [note] + t['know'][:1] + t['know'][2:]
        t['steps'] = t['steps'][:2] + [step]
    if end == 'story/':
        _, t['title'], h1, t['desc'], t['sub'], note, one, two, _, t['label'], *_ = STORY[c]
        t['know'] = [note] + t['know'][:1] + t['know'][2:]
        t['steps'] = [one, two, t['steps'][2]]
    if end == 'ringtone/':
        t['title'], h1, t['desc'], t['sub'], note, step = t['r']
        t['know'] = [note, t['m'][4]] + t['know'][:1] + t['know'][2:]
        t['steps'] = t['steps'][:2] + [step]
    if end == 'viral-score/':
        t['title'], h1, t['desc'], t['sub'], note, step = t['s']['r']
        t['know'] = [note] + t['know'][:1] + t['know'][2:]
        t['steps'] = t['steps'][:2] + [step]
    faq = [(q, a) for q, a in ([] if end else [t['wm']]) + list(t['faq']) if q]
    assert len(ui) == len(KEYS) and len(t['u']) == len(KEYS2) and len(CAPS[c]) == len(KEYS6) and len(APPS[c]) == len(OURS) + 1, c
    names = [ui[2], 'MP3', ui[5], STORY[c][0], t['ring'], t['s']['tab']]
    tabs = ''.join(f'<a href="{root}{folder(c)}{k}"{" aria-current=page" if k == end else ""}>{icon(m)}{e(n)}</a>' for (k, m), n in zip(TOOLS.items(), names))
    link = lambda k: root + folder(k) + end
    alts = '\n' + ''.join(f'<link rel="alternate" hreflang="{k}" href="{BASE}{folder(k)}{end}">' for k in L) + f'<link rel="alternate" hreflang="x-default" href="{BASE}{end}">'
    langs = ''.join(f'<span aria-current="page">{v["name"]}</span>' if k == c else f'<a href="{link(k)}" hreflang="{k}" lang="{k}" data-tip="{e(v["tip"])}">{v["name"]}</a>' for k, v in L.items())
    schema = [{'@context': 'https://schema.org', '@type': 'WebApplication', 'name': h1 + ' | VidGrab', 'url': url, 'inLanguage': c, 'description': t['desc'], 'applicationCategory': 'MultimediaApplication', 'operatingSystem': 'Any', 'browserRequirements': 'JavaScript', 'featureList': [a for a, _ in t['why']] + [x.split(':')[0].split('：')[0] for x in TOOLS_NEW[c][1:] + MORE[c][:1]], 'image': f'{BASE}icon-512.png', 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'}, 'publisher': {'@type': 'Organization', 'name': 'Khalid Mustafa Tech', 'url': BASE + 'apps/', 'sameAs': list(SOCIAL.values())}},
              {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faq]}]
    if end:
        schema.append({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'VidGrab', 'item': BASE + folder(c)}, {'@type': 'ListItem', 'position': 2, 'name': h1, 'item': url}]})
    app_page = e(APP_PLAY) + 'menu'
    guides = reads(c, root)
    dareme = '' if end == 'viral-score/' else f'<a class="dareme" href="{root}{folder(c)}viral-score/"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="46" pathLength="100" stroke-dasharray="75 100"/><circle class="fill" cx="60" cy="60" r="46" pathLength="100" stroke-dasharray="69 100"/><text x="60" y="74">92</text></svg><span><b>{e(t["s"]["r"][1])}</b>{e(t["s"]["r"][3])}</span>{PAL}</a>\n'
    why = ''.join(f'<li>{icon(i)}<h3>{e(a)}</h3><p>{e(b)}</p></li>' for i, (a, b) in zip(('shield', 'play', 'ring', 'copy', 'list', 'phone'), t['why']))
    return head(c, t['title'], t['desc'], url, root, alts, TOOLS[end], ads=end != 'viral-score/') + f'''
<script type="application/ld+json">{js(schema)}</script>
</head><body>
{bar(c, root + folder(c), root, app_page)}
<main>
<div class="band"><div class="wrap hero">
<div class="say"><h1>{e(h1)}{'' if end else f' <span>{e(hot)}</span>'}</h1><p class="sub">{e(t['sub'] if end else first(t['sub']))}</p></div>
<div class="side">{PHONE}{banner(c, root)}</div>
<div class="desk"><div class="perch">{banner(c, root)}<span class="rain" aria-hidden="true"><i></i><i></i><i></i></span>{PAL}</div><nav class="tabs" aria-label="TikTok">{tabs}</nav>
<form id="form"><label class="sr" for="links">{e(t['label'])}</label>
<div class="box"><textarea id="links" rows="1" spellcheck="false" autocapitalize="off" autocomplete="off" inputmode="url" placeholder="{e(t['label'])}"></textarea><button id="paste" type="button"><span>{icon('paste')}{e(t['paste'])}</span><span>{icon('clear')}{e(t['u'][8])}</span></button></div>
<p id="note" role="status"></p>
<button id="go">{icon('score' if end == 'viral-score/' else 'go')}{e(t['s']['tab'] if end == 'viral-score/' else t['go'])}</button>
{f'<p class="rights hint">{e(MORE[c][0])}</p>' if end == "viral-score/" else ""}<p class="rights">{e(NOTICE[c][0])} {e(t['rights'])}</p></form></div></div></div>
<div class="wrap">
<div class="tip" id="tip" hidden></div>
<noscript><p>JavaScript is needed to use this page.</p></noscript>
<div class="bar"><p id="status" role="status"></p><button id="saveall" type="button" hidden>{e(t['saveall'])}</button></div>
<ul id="results"></ul>
<div id="recent" hidden><div class="rhead"><h2>{e(t['u'][7])}</h2><button class="link" id="forget" type="button">{e(t['u'][8])}</button></div><div class="rlist"></div></div>
<ul class="chips" tabindex="0">{''.join(f'<li>{icon("check")}{e(x)}</li>' for x in t['chips'])}</ul>
<div class="tools"><button id="add" type="button" hidden>{e(t['add'])}</button><button id="share" type="button">{e(t['share'])}</button></div>
<section><h2>{e(t['how'])}</h2><ol class="steps">{''.join(f'<li><span>{e(x)}</span></li>' for x in t['steps'])}</ol></section>
{news(c, root) if end == '' else ''}{dareme}<section><h2>{e(t['why_h'])}</h2><ul class="why6">{why}</ul></section>
{ad(c, 0, end)}<section><h2>{e(t['dev_h'])}</h2><div class="devices">{''.join(f'<div>{DEV[k]}<h3>{e(a)}</h3><p>{e(b)}</p></div>' for k, (a, b) in enumerate(t['dev']))}</div></section>
<section class="faq"><h2>{e(t['faq_h'])}</h2>{''.join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in faq)}</section>
{ad(c, 1, end)}<section><h2>{e(t['know_h'])}</h2><ul class="know">{''.join(f'<li>{e(x)}</li>' for x in t['know'])}</ul></section>
{f'<section><h2>{READS[c]}</h2><ul class="reads">{guides}</ul></section>' if guides else ''}
<section class="app"><img src="{root}logo.webp" alt="" width="84" height="84" loading="lazy"><div><h2>{e(t['app_h'])}</h2><p>{e(t['app_p'])}</p><a class="install" href="{e(APP_PLAY)}page">{e(t['app_b'])}</a></div>{PHONE.replace('id="scr"', 'id="scr2"').replace('#scr)', '#scr2)')}</section>
{ours(c, root, end)}<section class="maker"><img src="{root}maker.webp" alt="Khalid Mustafa Tech" width="88" height="88" loading="lazy"><div><span>{e(BY[c])}</span><a href="{SITE}about.html"><bdi>Khalid Mustafa Tech</bdi></a></div></section>
</div></main>
<footer><div class="wrap"><nav class="langs" id="langs" aria-label="Language">{langs}</nav>
<a href="{root}privacy.html" hreflang="en">{e(t['privacy'])}</a> &middot; <a href="{root}terms.html" hreflang="en">{e(STORY[c][10])}</a> &middot; <a href="{root}about.html" hreflang="en">{e(STORY[c][11])}</a> &middot; <a href="{SITE}about.html">Khalid Mustafa Tech</a> &middot; <a href="mailto:{MAIL}">{MAIL}</a><br>{FOLLOW}<p class="notice">{e(NOTICE[c][0])} {e(t['rights'])} {e(NOTICE[c][1])} <a href="{root}privacy.html#copyright" hreflang="en">{e(NOTICE[c][2])}</a></p></div></footer>
<template id="gift"><li>{gift(c, root, True)}</li></template><template id="promo"><li class="app promo"><img src="{root}logo.webp" alt="" width="64" height="64"><div><h2>{e(t['app_h'])}</h2><p>{e(t['app_p'])}</p><a class="install" href="{e(APP_PLAY)}after_save" target="_blank" rel="noopener">{e(t['app_b'])}</a></div></li></template><template id="friend">{friend(c, t)}</template>
<script type="application/json" id="i18n">{js(i18n(c))}</script>
<script src="{root}sources.js?v={V}"></script><script src="{root}app.js?v={V}"></script>{f'<script src="{root}ads.js?v={V}" defer></script>' if ADS and end != "viral-score/" else ""}
<script data-goatcounter="https://kmtech.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body></html>
'''


def ours(c, root, end='', place=''):
    """Our own apps that fit this page. The source tag tells Play Console which page an install came from."""
    li = ''.join(f'<li><a href="https://play.google.com/store/apps/details?id={OURS[i][2]}&amp;referrer=utm_source%3Dvidgrab_web%26utm_medium%3D{place or end.strip("/") or "home"}_apps"><img src="{root}app-{OURS[i][0]}.webp" alt="" width="52" height="52" loading="lazy"><b><bdi>{e(OURS[i][1])}</bdi><span>{e(APPS[c][i + 1])}</span></b></a></li>' for i in FIRST[end])
    return f'<section class="ours"><h2>{e(APPS[c][0])}</h2><ul class="reads">{li}</ul></section>\n<section>{gift(c, root)}</section>\n'


READS = {'en': 'Helpful guides', 'ur-Latn': 'Tafseeli tareeqa', 'hi': 'काम की गाइड'} | READS2 | READS5


# guide slug per language for the new tools, in the order of NEW: text, translate, WhatsApp, ZIP, GIF
NEW_GUIDES = {'en': ['tiktok-video-to-text', 'translate-tiktok-caption', 'tiktok-video-for-whatsapp-status', '', 'tiktok-video-to-gif-sticker'],
              'es': ['tiktok-video-a-texto'], 'pt': ['', '', 'video-tiktok-para-estado-whatsapp'], 'id': ['video-tiktok-ke-teks'],
              'hi': ['tiktok-video-ka-text-kaise-nikale'], 'ur-Latn': ['', '', 'tiktok-video-whatsapp-status-mein']}
def apps_page(c):
    t = dict(zip(apps_words.KEYS, apps_words.W[c])); x = {k: e(v) for k, v in t.items()}
    url, root = BASE + apps_home(c), '../' * apps_home(c).count('/')
    key = {'id': 'in'}.get(c, c); pic = root + 'apps/i/'
    words = lambda a: a['t'].get(key) or a['t']['en']
    play = lambda a: f"https://play.google.com/store/apps/details?id={a['p']}&amp;referrer=utm_source%3Dvidgrab_web%26utm_medium%3Dmore_apps"
    by = {a['p']: a for a in APPS_PAGE}
    def big(p, third=False):
        a = by[p]; l, _, chips = words(a); i, look, art = apps_words.ART[p]; ok = a['s'] == 'live'; tag = f'a href="{play(a)}" target="_blank" rel="noopener"' if ok else 'div'
        return f'<{tag} class="k{" m3" if third else ""}" data-p="{p}" style="{look}"><div class="in"><div class="t"><img class="i" src="{pic}{p}.webp" alt=""><b><bdi>{e(a["n"])}</bdi></b><p>{e(l)}</p><div class="ch">{"".join(f"<span>{e(y)}</span>" for y in chips)}</div></div>{art.replace("@", pic)}<em>{STORE if ok else ""}{x["install"] if ok else x["soon"]}</em><u></u></div></{tag.split()[0]}>'
    def small(a):
        ok = a['s'] == 'live'; tag = f'a href="{play(a)}" target="_blank" rel="noopener"' if ok else 'div'
        return f'<{tag} class="s" data-p="{a["p"]}" style="--ac:{a["c"]}"><img src="{pic}{a["i"]}" alt="" loading="lazy"><span><b><bdi>{e(a["n"])}</bdi></b>{e(words(a)[0])}</span><em>{x["install"] if ok else x["soon"]}</em></{tag.split()[0]}>'
    order = [a['p'] for a in APPS_PAGE]
    row = lambda ps: ''.join(big(p, len(ps) % 2 and len(ps) > 2 and n >= len(ps) - 3) for n, p in enumerate(ps))  # an odd number ends with three in one row
    secs = ''.join(f'<section id="g{g}"><div class="sh"><h2>{x[f"g{g}"]}</h2><p>{x[f"g{g}p"]}</p></div><div class="bg">{row([p for p in order if apps_words.ART[p][0] == g and by[p]["s"] == "live"])}</div><div class="sg">{"".join(small(a) for a in APPS_PAGE if a["g"] == g and a["s"] == "live" and not a["big"])}</div></section>' for g in range(3))
    soon = row([a['p'] for a in APPS_PAGE if a['s'] == 'soon'])
    live = [a for a in APPS_PAGE if a['s'] == 'live']
    svg = lambda d: f'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>'
    prom = ''.join(f'<li>{svg(d)}<b>{x["p%d" % n]}</b><span>{x["p%dt" % n]}</span></li>' for n, d in enumerate(apps_words.PROM, 1))
    so = ''.join(f'<a href="{EVERYWHERE[n]}" rel="me noopener" target="_blank" style="--s:{col}">{svg(d)}{n}</a>' for n, col, d in apps_words.SOCIALS)
    alts = ''.join(f'<link rel="alternate" hreflang="{k}" href="{BASE}{apps_home(k)}">' for k in apps_words.W) + f'<link rel="alternate" hreflang="x-default" href="{BASE}apps/">'
    langs = ''.join(f'<span>{v[-1]}</span>' if k == c else f'<a href="{root}{apps_home(k)}" hreflang="{k}" lang="{k}">{v[-1]}</a>' for k, v in apps_words.W.items())
    schema = {'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': t['title'], 'url': url, 'inLanguage': c, 'author': {'@type': 'Person', 'name': 'Khalid Mustafa', 'url': SITE + 'about.html'}, 'hasPart': [{'@type': 'MobileApplication', 'name': a['n'], 'operatingSystem': 'Android', 'url': 'https://play.google.com/store/apps/details?id=' + a['p']} for a in live]}
    data = {'A': APPS_PAGE, 'T': {k: t[k] for k in ('install', 'soon', 'new', 'pause', 'play')}, 'lang': key, 'img': pic}
    first = live[0]
    return f'''<!doctype html>
<html lang="{c}"{' dir="rtl"' if c in RTL else ''} data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{CSP}"><title>{x['title']}</title><meta name="description" content="{x['desc']}">
<link rel="canonical" href="{url}">{alts}<meta name="theme-color" content="#060910"><meta name="referrer" content="no-referrer"><link rel="icon" href="{pic}km.webp">
<meta property="og:type" content="website"><meta property="og:title" content="{x['title']}"><meta property="og:description" content="{x['desc']}"><meta property="og:url" content="{url}"><meta property="og:image" content="{BASE}apps/og.jpg?v={V}"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="{root}apps/apps.css?v={V}"><script type="application/ld+json">{js(schema)}</script></head><body>
<header><div class="wrap"><a class="brand" href="#top"><img src="{pic}km.webp" width="40" height="40" alt=""><bdi>Khalid Mustafa Tech</bdi></a><nav class="tn"><a href="#g0">{x['apps']}</a><a href="#g2">{x['games']}</a><a href="#me">{x['about']}</a></nav></div></header>
<div class="stagebg" id="top"><div class="wrap ah"><div class="ahtxt"><div><h1>Khalid Mustafa&nbsp;Tech</h1><p class="tag">{x['tag']}</p><p>{x['intro']}</p></div><a class="now" href="{play(first)}" target="_blank" rel="noopener"><img src="{pic}{first['i']}" alt=""><span><b>{e(first['n'])}</b><i>{e(words(first)[0])}</i></span><em>{STORE}{x['install']}</em></a><div class="spinrow"><button class="spinb" type="button">{svg('M20 11a8 8 0 0 0-14.500-3.500L3 10M3 4v6h6M4 13a8 8 0 0 0 14.500 3.500L21 14M21 20v-6h-6')}{x['surprise']}</button></div></div>
<div class="orb"><div class="beam"></div><div class="ring a"></div><div class="ring b"></div><div class="wave"></div><span class="av mid"><img src="{pic}khalid.webp" alt="Khalid Mustafa"></span><img class="held" src="{pic}{first['i']}" alt=""><button class="pz" type="button"></button></div></div></div>
<main class="wrap"><div class="count"><div><b data-n="live">{len(live)}</b><span>{x['live']}</span></div><div><b data-n="games">{sum(a['g'] == 2 for a in live)}</b><span>{x['ofgames']}</span></div><div><b data-n="web">9</b><span>{x['web']}</span></div></div>
{secs}<section id="soon"><div class="sh"><h2>{x['soonh']}</h2><p>{x['soonp']}</p></div><div class="bg">{soon}</div><div class="sg"></div></section>
<ul class="prom">{prom}</ul>
<section class="who" id="me"><div class="port"><span class="av"><img src="{pic}khalid.webp" alt="Khalid Mustafa" loading="lazy"></span></div><div class="wt"><h2>{x['who']}</h2><p>{x['whop']}</p><div class="so"><a href="mailto:{MAIL}" style="--s:#5ce3ee">{svg('M4 6h16v12H4zM4 7l8 6 8-6')}{MAIL}</a>{so}</div><a class="again" href="{root}{folder(c)}">{x['back']}</a></div></section></main>
<footer class="kf"><div class="wrap"><img src="{pic}km.webp" width="32" height="32" alt=""><bdi>Khalid Mustafa Tech</bdi><nav class="tl">{langs}<a href="{root}privacy.html" hreflang="en">{e(L[c]['privacy'])}</a></nav></div></footer>
<div id="hc" role="status"><div class="hh"><img alt=""><div><b></b><small></small></div></div><p></p><div class="ch"></div></div>
<script type="application/json" id="data">{js(data)}</script><script src="{root}apps/apps.js?v={V}"></script>
<script data-goatcounter="https://kmtech.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body></html>
'''


DEMO = (  # a small moving picture for each new tool, drawn in CSS
    '<div class="demo talk"><i></i><i></i><i></i><i></i><i></i><u></u><u></u></div>',
    '<div class="demo swap"><i>Hello</i><i>سلام</i><i>Hola</i></div>',
    '<div class="demo parts"><i>15</i><i>15</i><i>15</i><i>15</i></div>',
    '<div class="demo zip"><i></i><i></i><i></i><u>ZIP</u></div>',
    f'<div class="demo gif">{PAL}<u>GIF</u></div>',
    '<div class="demo days"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>')


def news(c, root):
    h, *items = TOOLS_NEW[c]
    links = NEW_GUIDES.get(c, [])
    rows = [(x, f'{root}guide/{links[i]}/' if i < len(links) and links[i] else '') for i, x in enumerate(items)] + [(MORE[c][0], f'{root}{folder(c)}viral-score/')]
    out = ''
    for demo, (x, url) in zip(DEMO, rows):
        name, text = (y.strip() for y in re.split('[:：]', x, maxsplit=1))
        text = text[:1].upper() + text[1:]
        inner = f'{demo}<h3>{e(name)}</h3><p>{e(text)}</p>'
        out += f'<li><a href="{url}">{inner}</a></li>' if url else f'<li><div>{inner}</div></li>'
    mine = f'<p class="tomine"><a href="{root}{mine_home(c)}">{icon("check")}{e(mytiktok_words.W[c]["find"])}</a></p>' if c in mytiktok_words.W else ''
    mine += f'<p class="tomine"><a href="{root}{studio_home(c)}">{icon("video")}{e(studio_words.W[c]["h1"])}: {e(studio_words.W[c]["sub"])}</a></p>' if c in studio_words.W else ''
    return f'<section class="news"><h2>{e(h)}</h2><ul class="feat">{out}</ul>{mine}</section>\n'


def guide(g):
    slug, c, title, desc, h1, lead, secs, button, tool = g
    url, root = f'{BASE}guide/{slug}/', '../../'
    body = ''.join(f'<h2>{e(h)}</h2>' + ''.join('<ol>' + ''.join(f'<li>{e(y)}</li>' for y in x) + '</ol>' if isinstance(x, list) else f'<p>{e(x)}</p>' for x in items) for h, items in secs)
    home = root + folder(c)
    more = reads(c, root, slug) or reads('en', root)
    schema = [{'@context': 'https://schema.org', '@type': 'Article', 'headline': h1, 'description': desc, 'inLanguage': c, 'datePublished': '2026-12-28', 'dateModified': '@@CHANGED@@', 'image': f'{BASE}og/{c}.jpg', 'author': {'@type': 'Organization', 'name': 'Khalid Mustafa Tech', 'url': SITE + 'about.html', 'sameAs': list(SOCIAL.values())}, 'mainEntityOfPage': url},
              {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'VidGrab', 'item': BASE + folder(c)}, {'@type': 'ListItem', 'position': 2, 'name': h1, 'item': url}]}]
    return head(c, title, desc, url, root) + f'''
<script type="application/ld+json">{js(schema)}</script>
</head><body>
{bar(c, home, root)}
<main class="wrap doc"><nav class="crumb"><a href="{home}">VidGrab</a> &rsaquo; {e(h1)}</nav>
<h1>{e(h1)}</h1><p class="sub">{e(lead)}</p>{body}
<p style="margin:34px 0"><a class="install" href="{home}{tool}">{e(button)}</a></p>
<h2>{READS[c]}</h2><ul class="reads">{more}</ul>
{ours(c, root, tool if tool in FIRST else '', 'guide')}<section class="maker"><img src="{root}maker.webp" alt="Khalid Mustafa Tech" width="88" height="88" loading="lazy"><div><span>{e(BY[c])}</span><a href="{SITE}about.html"><bdi>Khalid Mustafa Tech</bdi></a></div></section></main>
<footer><div class="wrap"><a href="{home}">VidGrab</a> &middot; <a href="{root}privacy.html">{e(L[c]['privacy'])}</a> &middot; <a href="{SITE}about.html">Khalid Mustafa Tech</a> &middot; {FOLLOW}</div></footer>
<script data-goatcounter="https://kmtech.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body></html>
'''


ADS_TEXT = '''<h2>Google ads and cookies</h2>
<p>This site uses Google AdSense to pay for itself. Google and other third-party vendors use cookies to show ads based on your earlier visits to this site and other websites. Google and its partners may read or place cookies in your browser, or use web beacons, your IP address and other identifiers, to show and measure ads.</p>
<ul class="know"><li>You can turn off personalised ads in <a href="https://myadcenter.google.com/">Google’s My Ad Center</a>.</li><li>You can opt out of many other vendors at <a href="https://www.aboutads.info/choices/">aboutads.info</a>.</li><li>Where the law asks for it, a message from Google asks for your choice first.</li><li>Google explains how it uses this information in <a href="https://policies.google.com/technologies/partner-sites">How Google uses information from sites that use its services</a>.</li></ul>
<p>The link you paste and the files you save are not given to the ad companies by us. In the European Economic Area, the United Kingdom and Switzerland this site loads no ads for now.</p>
''' + ''.join(f'<details lang="{k}"{" dir=rtl" if k in ("ur", "ar") else ""}><summary>{L[k]["name"]}</summary><p>{html.escape(v[1])}</p></details>' for k, v in AD_WORDS.items() if k != 'en') + '\n' if ADS else ''

FOOT = f'''<footer><div class="wrap"><a href="./">VidGrab</a> &middot; <a href="privacy.html">Privacy</a> &middot; <a href="terms.html">Terms</a> &middot; <a href="about.html">About and contact</a> &middot; <a href="credits.html">Credits</a> &middot; <a href="{SITE}about.html">Khalid Mustafa Tech</a> &middot; {FOLLOW}</div></footer>'''

TERMS = f'''
{bar('en', './', './')}
<main class="wrap doc"><h1>Terms of use</h1>
<p>Effective 29 December 2026. These terms are for VidGrab Web, a free page made by Khalid Mustafa Tech. By using it you agree to them. If you do not agree, please do not use it.</p>
<h2>What you may do</h2>
<ul class="know"><li>Save your own videos, photos and sounds, or ones whose owner has allowed you to keep them.</li><li>Use the page for free, without an account.</li><li>Share the scores, pictures and clips that the page makes for you.</li></ul>
<h2>What you may not do</h2>
<ul class="know"><li>Publish or sell another person’s work as your own, or without permission.</li><li>Use saved files to harass, track or harm anyone.</li><li>Try to reach private accounts or posts. VidGrab only finds what TikTok shows to everybody.</li><li>Send automatic mass requests through this page, or try to break it.</li></ul>
<h2>Your responsibility</h2>
<p>You decide what you save and what you do with it. Follow copyright law, TikTok’s terms and the law of your country.</p>
<h2>No promise</h2>
<p>The page is offered as it is. It depends on TikWM and TikTok, which we do not control, so a post may not be found and the page may stop working at any time. As far as the law allows, we are not liable for loss that comes from using it. Nothing here takes away rights that the law gives you.</p>
<h2>Viral Score</h2>
<p>The score is our own calculation from public numbers, made for fun. It is not a figure from TikTok and is no promise of views.</p>
<h2>Names</h2>
<p>TikTok is a trademark of its owner. VidGrab is independent and is not made, approved or sponsored by TikTok or TikWM.</p>
<h2>Changes and questions</h2>
<p>If these terms change, the date above changes too. See also <a href="privacy.html">Privacy and copyright</a>. Questions: <a href="mailto:{MAIL}">{MAIL}</a>.</p></main>
{FOOT}
<script data-goatcounter="https://kmtech.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body></html>
'''

ABOUT = f'''
{bar('en', './', './')}
<main class="wrap doc"><h1>About VidGrab</h1>
<p class="sub">A small, honest page for saving public TikTok posts, made by Khalid Mustafa Tech in Pakistan.</p>
<h2>Why it exists</h2>
<p>Many download pages are full of false buttons and pop-ups. VidGrab has one button for one job, says what it does with your link, and works in {len(L)} languages.</p>
<h2>What it can do</h2>
<ul class="know"><li>Save a public video as MP4, or its sound as MP3.</li><li>Save every picture of a photo post, or turn the post into one video with its sound.</li><li>Find the public stories of an account.</li><li>Cut a ringtone from a sound.</li><li>Give a post a Viral Score and let two videos compete.</li><li>Write down what is said in a video, as text or subtitles, or as a new video with the words on it.</li><li>Translate the caption and the spoken words.</li><li>Read several videos of one account together and show its best day, hour, length and hashtags.</li></ul>
<h2>How it works</h2>
<p>The page runs in your browser. TikWM finds the file and TikTok’s servers deliver it. We have no server of our own and do not receive your links. Details are on the page <a href="privacy.html">Privacy and copyright</a>.</p>
<h2>Contact</h2>
<p>Write to <a href="mailto:{MAIL}">{MAIL}</a> about a fault, an idea, a better translation or a copyright concern. For a fault, please name your phone or computer and your browser, and add the link you used.</p>
<h2>Follow us</h2>
<p>New tools and short how-to videos: {FOLLOW}.</p>
<section class="maker"><img src="./maker.webp" alt="Khalid Mustafa Tech" width="88" height="88" loading="lazy"><div><span>Made by</span><a href="{SITE}about.html"><bdi>Khalid Mustafa Tech</bdi></a></div></section></main>
{FOOT}
<script data-goatcounter="https://kmtech.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body></html>
'''

PRIVACY = f'''
{bar('en', './', './')}
<main class="wrap doc"><h1>Privacy and copyright</h1>
<p>Effective 31 December 2026. This page is about VidGrab Web. The Android app has <a href="{SITE}privacy/vidgrab.html">its own policy</a>.</p>
<h2>What happens to your link</h2>
<p>VidGrab Web runs in your browser. We have no server and no account system{"" if ADS else " and no ads on this page"}, and we do not receive or keep your links or files.</p>
<ul class="know"><li><b>My TikTok</b> (the page that opens your TikTok data file) sends nothing at all. The file is read in your browser; the page is not allowed to contact any other address and has no ads and no visitor counting. It reads your lists of followers, following, likes, favourites and posts, and the times of videos you watched. Messages, comments, searches, phone number, e-mail, birthday, login history and orders are stepped over. Nothing is stored in the browser; a list you save for next time is a file on your own device.</li><li><b>TikWM (tikwm.com)</b> receives the link or @username you enter, your IP address and ordinary browser details, to find the file.</li><li><b>TikTok’s file servers</b> receive your IP address and browser details when the cover picture and the file are loaded.</li><li><b>GitHub Pages</b> hosts this page, and <b>Cloudflare</b> delivers it and protects it from attacks. Both receive your IP address and ordinary browser details, as any web host does.</li><li><b>GoatCounter (goatcounter.com)</b> counts visits for us: the page address, the page you came from, your country, browser and screen size. It also counts taps on the banner of our own app, and which steps are used here: paste, download, save, share or an error. Only the name of the step is counted, never your link or the video. It sets no cookies and does not receive the links you enter.</li><li><b>Hugging Face</b> delivers the speech reader the first time you use “What is said”. It receives your IP address, never the video or its words.</li><li><b>Google Translate</b> receives the text only if you choose to open it there.</li></ul>
<p>The Google Play links on this page carry a tag that says the visit came from here. These services follow their own policies and we do not control them. Do not enter a link that you want to keep private. Your browser keeps an offline copy of this page, which you can remove by clearing its site data.</p>
{ADS_TEXT}<h2>What stays on your device</h2>
<p>If you have allowed your browser to let this page read the clipboard, the page looks there for a TikTok link when you open it or come back to it, and puts that link in the box. Anything else in the clipboard is ignored. Nothing is sent until you tap Download.</p>
<p>The page remembers your choice of light or dark and the last twelve posts you saved, so that you can open them again. This list is kept only in your browser and is not sent to us. The Clear button beside the list removes it. Ringtones are cut and videos of photo posts, scores and battles are made inside your browser, and the code for opening a video on your phone is drawn there too.</p>
<p>The page with all our apps reads its list of apps and icons from GitHub (raw.githubusercontent.com and api.github.com), or from a copy at cdn.jsdelivr.net when GitHub does not answer. Whichever it is receives your IP address and browser details.</p>
<h2 id="copyright">Copyright</h2>
<p>Videos belong to the people who made them. Save only your own videos or ones you have permission to keep, and follow TikTok’s terms and your local law. VidGrab does not host, copy or list any video, and it does not open private videos.</p>
<p>If you hold rights in a work and have a concern about this page, write to <a href="mailto:{MAIL}">{MAIL}</a>.</p>
<p>VidGrab is not made, approved or sponsored by TikTok or TikWM.</p></main>
{FOOT}
<script data-goatcounter="https://kmtech.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body></html>
'''


OUT = Path(sys.argv[2]) if ADS and len(sys.argv) > 2 else ROOT


def dated(p, s):
    """The day this page last changed for a reader. Styles, scripts and version numbers do not count."""
    told = re.sub(r'<(script|style)(?![^>]*ld\+json)[^>]*>.*?</\1>|<meta http-equiv[^>]*>|\?v=\d+| (?!href=|content=|alt=|src=)[\w-]+="[^"]*"', '', s, flags=re.S)
    mark = hashlib.sha256(told.encode()).hexdigest()[:16]
    if SEEN.get(p, [''])[0] != mark:
        SEEN[p] = [mark, TODAY]
    return SEEN[p][1]


# Every module that is not ours, with its version. Add a line here whenever something enters vendor/.
CREDITS = f'''
{bar('en', './', './')}
<main class="wrap doc"><h1>Credits and licences</h1>
<p class="sub">VidGrab is our own work, with the help of these open programs. Thank you to the people who made them.</p>
<h2>Programs kept on this site</h2>
<ul class="know"><li><b><a href="https://github.com/huggingface/transformers.js">Transformers.js 3.7.1</a></b> by Hugging Face runs the speech reader in your browser. <a href="./vendor/transformers-3.7.1/LICENSE">Apache License 2.0</a>.</li><li><b><a href="https://github.com/microsoft/onnxruntime">ONNX Runtime Web</a></b> by Microsoft does the calculating inside Transformers.js. MIT License.</li><li><b><a href="https://github.com/Vanilagy/mediabunny">Mediabunny 1.66.8</a></b> by Vanilagy cuts a video into WhatsApp status parts. <a href="./vendor/mediabunny-1.66.8/LICENSE">Mozilla Public License 2.0</a>. Its source code is at the link, and we have not changed it.</li></ul>
<h2>Models your browser loads</h2>
<ul class="know"><li><b><a href="https://huggingface.co/openai/whisper-tiny">Whisper tiny</a> and <a href="https://huggingface.co/openai/whisper-base">Whisper base</a></b> by OpenAI turn speech into text. Apache License 2.0. The browser versions are by Xenova: <a href="https://huggingface.co/Xenova/whisper-tiny">tiny</a>, <a href="https://huggingface.co/Xenova/whisper-base">base</a>. They come from Hugging Face, and only when you ask for the words of a video.</li></ul>
</main>
{FOOT}
</body></html>
'''


# The page that reads a visitor's own TikTok data file. Its policy lets nothing out: no other host, no ads, no counting.
CSP_MINE = CSP.replace(" https://gc.zgo.at 'wasm-unsafe-eval'", '').replace("img-src 'self' https: data:", "img-src 'self' blob: data:").replace('media-src https: blob:; ', '').replace("connect-src 'self' https:", "connect-src 'self'").replace('frame-src https://www.tiktok.com; ', '')
CSP_MINE = CSP_MINE.replace("form-action 'self'", "form-action 'none'") + "; require-trusted-types-for 'script'; trusted-types 'none'"
assert 'https:' not in CSP_MINE and 'unsafe-eval' not in CSP_MINE
mine_home = lambda c: folder(c) + 'my-tiktok/'
MINE_CSS = re.sub(r'\s*\n\s*', '', (ROOT / 'mytiktok.css').read_text(encoding='utf-8'))


def my_tiktok(c):
    w, root, url = mytiktok_words.W[c], '../' * (1 if c == 'en' else 2), BASE + mine_home(c)
    home = root + folder(c)
    alts = '\n' + ''.join(f'<link rel="alternate" hreflang="{k}" href="{BASE}{mine_home(k)}">' for k in mytiktok_words.W) + f'<link rel="alternate" hreflang="x-default" href="{BASE}my-tiktok/">'
    top = head(c, w['title'], w['desc'], url, root, alts).replace(f'content="{CSP}"', f'content="{CSP_MINE}"').replace(f' data-root="{root}"', f' data-root="{root}" data-home="{home}"', 1).replace('</style>', MINE_CSS + '</style>')
    assert CSP_MINE in top
    langs = ''.join(f'<a href="{root}{mine_home(k)}" hreflang="{k}" lang="{k}"{" aria-current=page" if k == c else ""}>{L[k]["name"]}</a>' for k in mytiktok_words.W)
    faq = [(w[f'q{n}'], w[f'a{n}']) for n in (1, 2, 3)]
    schema = [{'@context': 'https://schema.org', '@type': 'WebApplication', 'name': w['h1'] + ' | VidGrab', 'url': url, 'inLanguage': c, 'description': w['desc'], 'applicationCategory': 'UtilitiesApplication', 'operatingSystem': 'Any', 'browserRequirements': 'JavaScript', 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'}, 'publisher': {'@type': 'Organization', 'name': 'Khalid Mustafa Tech', 'url': BASE + 'apps/', 'sameAs': list(SOCIAL.values())}},
              {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faq]},
              {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'VidGrab', 'item': BASE + folder(c)}, {'@type': 'ListItem', 'position': 2, 'name': w['h1'], 'item': url}]}]
    t = L[c]
    tools = ''.join(f'<li><a href="{home}{k}">{e(n)}</a></li>' for k, n in zip(TOOLS, (t['ui'][2], 'MP3', t['ui'][5], STORY[c][0], t['ring'], t['s']['tab'])))
    step = lambda n, demo: f'<li><div class="mpic" aria-hidden="true">{demo}</div><p>{e(w[n])}</p></li>'
    row = lambda x, on=False: f'<i class="{"on" if on else ""}">{x}</i>'
    return top + f'''
<script type="application/ld+json">{js(schema)}</script>
</head><body>
{bar(c, home, root)}
<main class="wrap mine"><nav class="crumb"><a href="{home}">VidGrab</a> &rsaquo; {e(w['h1'])}</nav><h1>{e(w['ask'])}</h1><p class="sub">{e(w['sub'])}</p>
<section id="drop"><input id="file" type="file" accept=".json,.zip,.txt,application/json,application/zip" hidden><input id="older" type="file" accept=".json,.zip,application/json,application/zip" hidden><button id="pick" class="save main1" type="button">{e(w['open'])}</button><p class="user">{e(w['drop'])}</p><button id="demo" class="again" type="button">{e(w['demo'])}</button><p class="safe">{icon('check')}{e(w['private'])}</p></section>
<p id="said" class="note" role="status"></p>
<section id="out"></section>
<p><button id="wipe" class="again" type="button" hidden>{e(w['delete'])}</button></p>
<h2>{e(w['guide'])}</h2>
<ol class="msteps">{step('g1', row('☰') + row('Settings and privacy', True) + row('Account'))}{step('g2', row('Download your data') + row('All data', True) + row('JSON', True))}{step('g3', row('1') + row('2') + row('3', True))}{step('g4', row('user_data_tiktok.zip', True))}</ol>
<p><button id="remind" class="again" type="button">{e(w['remind'])}</button></p>
<h2>{e(w['reads'])}</h2><ul class="know"><li>{e(w['r1'])}</li><li>{e(w['r2'])}</li><li>{e(w['r3'])}</li></ul>
<div class="faq"><h2>{e(t['faq_h'])}</h2>{''.join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in faq)}</div>
<h2>{e(w['tools'])}</h2><ul class="reads">{tools}</ul>
<section class="app"><img src="{root}logo.webp" alt="" width="84" height="84" loading="lazy"><div><h2>{e(t['app_h'])}</h2><p>{e(t['app_p'])}</p><a class="install" href="{e(APP_PLAY)}my_tiktok" target="_blank" rel="noopener">{e(t['app_b'])}</a></div></section>
<nav class="langs" id="langs" aria-label="Language">{langs}</nav></main>
<footer><div class="wrap"><a href="{home}">VidGrab</a> &middot; <a href="{root}privacy.html" hreflang="en">{e(L[c]['privacy'])}</a> &middot; <a href="{root}terms.html" hreflang="en">{e(STORY[c][10])}</a> &middot; <a href="{root}about.html" hreflang="en">{e(STORY[c][11])}</a></div></footer>
<script type="application/json" id="words">{js({k: v for k, v in w.items() if k not in {'title', 'desc', 'sub', 'guide', 'g1', 'g2', 'g3', 'g4', 'ask', 'reads', 'r1', 'r2', 'r3', 'q1', 'a1', 'q2', 'a2', 'q3', 'a3', 'tools', 'find'}})}</script><script src="{root}mydata.js?v={V}"></script><script src="{root}mytiktok.js?v={V}"></script>
</body></html>
'''


# Studio: the visitor's own video, edited in the browser. Its policy lets only the speech models in (from Hugging Face) and no ads or counting.
CSP_STUDIO = CSP.replace(" https://gc.zgo.at", '').replace("img-src 'self' https: data:", "img-src 'self' blob: data:").replace('media-src https: blob:', 'media-src blob:').replace("connect-src 'self' https:", "connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co").replace('frame-src https://www.tiktok.com; ', '').replace("form-action 'self'", "form-action 'none'")
assert CSP_STUDIO != CSP and 'gc.zgo.at' not in CSP_STUDIO and 'tiktok.com' not in CSP_STUDIO
studio_home = lambda c: folder(c) + 'studio/'
STUDIO_CSS = re.sub(r'\s*\n\s*', '', (ROOT / 'studio.css').read_text(encoding='utf-8'))
STUDIO_TOOLS = 'split trim shape compress mute sound words gif ring text'.split()


def studio(c):
    w, root, url = studio_words.W[c], '../' * (1 if c == 'en' else 2), BASE + studio_home(c)
    home = root + folder(c)
    alts = '\n' + ''.join(f'<link rel="alternate" hreflang="{k}" href="{BASE}{studio_home(k)}">' for k in studio_words.W) + f'<link rel="alternate" hreflang="x-default" href="{BASE}studio/">'
    top = head(c, w['title'], w['desc'], url, root, alts).replace(f'content="{CSP}"', f'content="{CSP_STUDIO}"').replace(f' data-root="{root}"', f' data-root="{root}" data-home="{home}"', 1).replace('</style>', STUDIO_CSS + '</style>')
    assert CSP_STUDIO in top
    langs = ''.join(f'<a href="{root}{studio_home(k)}" hreflang="{k}" lang="{k}"{" aria-current=page" if k == c else ""}>{L[k]["name"]}</a>' for k in studio_words.W)
    schema = [{'@context': 'https://schema.org', '@type': 'WebApplication', 'name': w['h1'] + ' | VidGrab', 'url': url, 'inLanguage': c, 'description': w['desc'], 'applicationCategory': 'MultimediaApplication', 'operatingSystem': 'Any', 'browserRequirements': 'Requires a current Chrome, Edge, Safari or Firefox', 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'}},
              {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'VidGrab', 'item': BASE + folder(c)}, {'@type': 'ListItem', 'position': 2, 'name': w['h1'], 'item': url}]}]
    t = L[c]
    return top + f'''
<script type="application/ld+json">{js(schema)}</script>
</head><body>
{bar(c, home, root)}
<main class="wrap studio"><nav class="crumb"><a href="{home}">VidGrab</a> &rsaquo; {e(w['h1'])}</nav><h1>{e(w['h1'])}</h1><p class="sub">{e(w['sub'])}</p>
<section id="drop"><input id="file" type="file" accept="video/*,.mp4,.mov,.m4v,.webm,.mkv" hidden><button id="pick" class="save main1" type="button">{e(w['open'])}</button><span>{e(w['drop'])}</span><p class="safe">{icon("check")}<span>{e(w['priv'])}</span></p></section>
<p id="note" class="note" role="status"></p>
<section id="work" hidden><video id="view" controls playsinline preload="metadata"></video><p id="info" class="info"></p>
<div class="saves"><button id="undo" class="again" type="button" disabled>{e(w['undo'])}</button><button id="another" class="again" type="button">{e(w['another'])}</button></div></section>
<h2>{e(w['tools_h'])}</h2><div id="tools" class="tools"></div><div id="panel"></div>
<nav class="langs" id="langs" aria-label="Language">{langs}</nav></main>
<footer><div class="wrap"><a href="{home}">VidGrab</a> &middot; <a href="{root}privacy.html" hreflang="en">{e(t['privacy'])}</a> &middot; <a href="{root}terms.html" hreflang="en">{e(STORY[c][10])}</a> &middot; <a href="{root}about.html" hreflang="en">{e(STORY[c][11])}</a> &middot; <a href="{root}credits.html" hreflang="en">Credits</a></div></footer>
<script type="application/json" id="i18n">{js(i18n(c))}</script><script type="application/json" id="words">{js({k: v for k, v in w.items() if k not in {'title', 'desc', 'sub'}})}</script><script src="{root}studio.js?v={V}"></script>
</body></html>
'''


def write(p, s):
    if p.endswith('.html'):
        s = s.replace('@@CHANGED@@', dated(p, s))
    (OUT / p).parent.mkdir(parents=True, exist_ok=True)
    (OUT / p).write_text(s, encoding='utf-8', newline='\n')


if __name__ == '__main__':
    for c in L:
        for end in TOOLS:
            write(folder(c) + end + 'index.html', page(c, end))
    write('privacy.html', head('en', 'Privacy and copyright – VidGrab Web', 'What VidGrab Web sends, to whom, and how to raise a copyright concern.', BASE + 'privacy.html', './') + '\n</head><body>' + PRIVACY)
    write('terms.html', head('en', 'Terms of use – VidGrab Web', 'What you may and may not do with VidGrab Web, in plain words.', BASE + 'terms.html', './') + '\n</head><body>' + TERMS)
    write('about.html', head('en', 'About and contact – VidGrab Web', 'Who makes VidGrab Web, what it can do, and how to reach us.', BASE + 'about.html', './') + '\n</head><body>' + ABOUT)
    write('credits.html', head('en', 'Credits and licences – VidGrab Web', 'The open programs and models that VidGrab Web uses, who made them, and their licences.', BASE + 'credits.html', './') + '\n</head><body>' + CREDITS)
    # GitHub Pages shows this file for any address that does not exist, at any depth: so every address in it starts at the root.
    write('404.html', head('en', 'Page not found | VidGrab', 'This page does not exist.', BASE, '/', '<meta name="robots" content="noindex">') + '\n</head><body>' + bar('en', '/', '/')
          + '<main class="wrap doc"><h1>This page does not exist</h1><p class="sub">The address may be old or mistyped. The tools are all here:</p><p style="margin:26px 0"><a class="install" href="/">Open VidGrab</a></p>'
          + '<nav class="langs" aria-label="Language">' + ''.join(f'<a href="/{folder(k)}" hreflang="{k}" lang="{k}">{v["name"]}</a>' for k, v in L.items()) + '</nav></main>' + FOOT.replace('href="./', 'href="/').replace('href="privacy', 'href="/privacy').replace('href="terms', 'href="/terms').replace('href="about', 'href="/about').replace('href="credits', 'href="/credits') + '\n</body></html>\n')
    for c in apps_words.W:
        write(apps_home(c) + 'index.html', apps_page(c))
    for c in mytiktok_words.W:
        write(mine_home(c) + 'index.html', my_tiktok(c))
    for c in studio_words.W:
        write(studio_home(c) + 'index.html', studio(c))
    for g in GUIDES:
        write(f'guide/{g[0]}/index.html', guide(g))
    urls = [BASE + folder(c) + end for end in TOOLS for c in L] + [f'{BASE}guide/{g[0]}/' for g in GUIDES] + [BASE + p for p in ('privacy.html', 'terms.html', 'about.html', 'credits.html')] + [BASE + apps_home(c) for c in apps_words.W] + [BASE + mine_home(c) for c in mytiktok_words.W] + [BASE + studio_home(c) for c in studio_words.W]
    write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{u}</loc><lastmod>{SEEN[(u[len(BASE):] + 'index.html') if u.endswith('/') else u[len(BASE):]][1]}</lastmod></url>\n' for u in urls) + '</urlset>\n')
    write('manifest.webmanifest', json.dumps({'name': 'VidGrab Web', 'short_name': 'VidGrab', 'description': L['en']['desc'] + ' Also text and subtitles, translation, WhatsApp status parts, ZIP, GIF and profile reports.', 'start_url': './', 'scope': './', 'display': 'standalone', 'background_color': '#07131c', 'theme_color': '#07131c', 'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'}], 'share_target': {'action': './', 'method': 'GET', 'enctype': 'application/x-www-form-urlencoded', 'params': {'title': 'title', 'text': 'text', 'url': 'url'}}}, indent=1))
    if OUT == ROOT:
        DATES.write_text(json.dumps(SEEN, indent=0, sort_keys=True) + '\n', encoding='utf-8', newline='\n')
    write('.nojekyll', '')
    print('built', len(L), 'languages')
