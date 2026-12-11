(() => {
  if (window.__rsvpInitialized) return;
  window.__rsvpInitialized = true;

  // 1. GANTI DENGAN PROJECT URL & ANON PUBLIC KEY DARI SUPABASE
  const SUPABASE_URL = 'https://byutcfbswknlibeijoeo.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ5dXRjZmJzd2tubGliZWlqb2VvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3MDMyMDQsImV4cCI6MjExMjI3OTIwNH0.YRkg-jQL8Rm8COj95_0z2osrwK7Yo7uyjx73pLr-or0';
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // Ambil ID persis seperti index.html yang berjalan lancar
  const guestId = new URLSearchParams(window.location.search).get('id');

  const rsvpSection = document.getElementById('rsvp');
  if (!rsvpSection) return;

  const loadingEl = document.getElementById('rsvp-loading');
  const invalidEl = document.getElementById('rsvp-invalid');
  const invalidReasonEl = document.getElementById('rsvp-invalid-reason');
  const doneEl = document.getElementById('rsvp-done');
  const formEl = document.getElementById('form-rsvp');

  const inputNama = formEl.querySelector('#nama');
  const selectKehadiran = formEl.querySelector('#kehadiran');
  const textareaPesan = formEl.querySelector('#ucapan') || formEl.querySelector('#ucapan');

  const wishesModal = document.getElementById('wishes-modal');
  const openModalBtn = document.getElementById('btn-open-wishes-modal');
  const confirmModal = document.getElementById('rsvp-confirm-modal');

  let currentGuestData = null;
  let isEditMode = false;
  let toastTimer = null;

  const MAX_PREVIEW_CHARS = 160;
  const MAX_PREVIEW_LINES = 3;

  function showToast(message, isError = false) {
    const toast = document.getElementById('rsvp-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden', 'bg-espresso', 'bg-red-900');
    toast.classList.add(isError ? 'bg-red-900' : 'bg-espresso');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 3200);
  }

  function showConfirmModal() {
    return new Promise((resolve) => {
      confirmModal.classList.remove('hidden');
      document.body.classList.add('overflow-hidden');

      const btnYes = document.getElementById('btn-confirm-yes');
      const btnCancel = document.getElementById('btn-confirm-cancel');

      const cleanup = (result) => {
        confirmModal.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
        btnYes.removeEventListener('click', onYes);
        btnCancel.removeEventListener('click', onCancel);
        confirmModal.removeEventListener('click', onBackdrop);
        resolve(result);
      };

      const onYes = () => cleanup(true);
      const onCancel = () => cleanup(false);
      const onBackdrop = (e) => { if (e.target === confirmModal) cleanup(false); };

      btnYes.addEventListener('click', onYes);
      btnCancel.addEventListener('click', onCancel);
      confirmModal.addEventListener('click', onBackdrop);
    });
  }

  function escapeHTML(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getTruncatedText(text) {
    const lines = text.split('\n');
    let shortText = text;
    let isTruncated = false;

    if (lines.length > MAX_PREVIEW_LINES) {
      shortText = lines.slice(0, MAX_PREVIEW_LINES).join('\n');
      isTruncated = true;
    }
    if (shortText.length > MAX_PREVIEW_CHARS) {
      shortText = shortText.slice(0, MAX_PREVIEW_CHARS).trimEnd();
      isTruncated = true;
    }
    return { isTruncated, shortText: isTruncated ? shortText + '...' : text };
  }

  function formatWaktuRelatif(isoString, isEdited) {
    if (!isoString) return '';
    const editedSuffix = isEdited ? ' • diedited' : '';
    const parsedDate = new Date(isoString);
    if (isNaN(parsedDate.getTime())) return '';

    const diffMin = Math.floor((new Date() - parsedDate) / 60000);
    const diffHr = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr / 24);

    if (diffMin < 1) return `Baru saja${editedSuffix}`;
    if (diffMin < 60) return `${diffMin} menit yang lalu${editedSuffix}`;
    if (diffHr < 24) return `${diffHr} jam yang lalu${editedSuffix}`;
    if (diffDay < 7) return `${diffDay} hari yang lalu${editedSuffix}`;

    const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const wibDate = new Date(parsedDate.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
    const jam = String(wibDate.getHours()).padStart(2, '0');
    const mnt = String(wibDate.getMinutes()).padStart(2, '0');
    return `${wibDate.getDate()} ${bulan[wibDate.getMonth()]} ${wibDate.getFullYear()}, ${jam}:${mnt} WIB${editedSuffix}`;
  }

  function buildWishCardHTML(item, index, scope) {
    const isHadir = item.kehadiran === 'Hadir';
    const badgeClass = isHadir ? 'bg-espresso text-cream' : 'bg-espresso/15 text-espresso';
    const rawMsg = String(item.pesan || '');
    const { isTruncated, shortText } = getTruncatedText(rawMsg);
    const msgId = `wish-msg-${scope}-${index}`;

    return `
      <div class="p-4 rounded-2xl bg-sand/25 border border-espresso/10 flex flex-col gap-1.5">
        <div class="flex items-center justify-between gap-2">
          <h4 class="font-serif font-semibold text-base text-espresso leading-snug capitalize ">
            ${escapeHTML(item.nama_tamu)}
          </h4>
          <span class="text-[10px] font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap ${badgeClass}">
            ${escapeHTML(item.kehadiran)}
          </span>
        </div>
        <p id="${msgId}" data-expanded="false" class="text-xs leading-relaxed text-espresso/85 whitespace-pre-line break-words">${escapeHTML(shortText)}</p>
        ${isTruncated ? `<button type="button" class="btn-read-more self-start text-[11px] font-semibold text-espresso underline underline-offset-2 hover:opacity-75 cursor-pointer" data-target="${msgId}" data-full="${escapeHTML(rawMsg)}" data-short="${escapeHTML(shortText)}">Baca selengkapnya</button>` : ''}
        <span class="text-[10px] text-espresso/55 mt-0.5">
          ${escapeHTML(formatWaktuRelatif(item.waktu_submit, item.is_edited))}
        </span>
      </div>
    `;
  }

  document.addEventListener('click', (e) => {
    if (!e.target.classList.contains('btn-read-more')) return;
    const btn = e.target;
    const targetEl = document.getElementById(btn.dataset.target);
    if (!targetEl) return;

    const expanded = targetEl.dataset.expanded === 'true';
    targetEl.textContent = expanded ? btn.dataset.short : btn.dataset.full;
    targetEl.dataset.expanded = expanded ? 'false' : 'true';
    btn.textContent = expanded ? 'Baca selengkapnya' : 'Sembunyikan';
  });

  const openWishesModal = () => { wishesModal.classList.remove('hidden'); document.body.classList.add('overflow-hidden'); };
  const closeWishesModal = () => { wishesModal.classList.add('hidden'); document.body.classList.remove('overflow-hidden'); };

  openModalBtn.addEventListener('click', openWishesModal);
  document.getElementById('btn-close-wishes-modal').addEventListener('click', closeWishesModal);
  wishesModal.addEventListener('click', (e) => { if (e.target === wishesModal) closeWishesModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !wishesModal.classList.contains('hidden')) closeWishesModal();
  });

  // Edit RSVP
  document.getElementById('btn-edit-rsvp').addEventListener('click', () => {
    if (!currentGuestData) return;
    isEditMode = true;
    document.getElementById('edit-mode-banner').classList.remove('hidden');
    inputNama.value = currentGuestData.nama_tamu;
    selectKehadiran.value = currentGuestData.kehadiran;
    textareaPesan.value = currentGuestData.pesan;
    document.getElementById('btn-submit-rsvp').textContent = 'Simpan Perubahan';
    document.getElementById('btn-cancel-edit').classList.remove('hidden');

    doneEl.classList.add('hidden');
    formEl.classList.remove('hidden');
  });

  document.getElementById('btn-cancel-edit').addEventListener('click', () => {
    isEditMode = false;
    formEl.classList.add('hidden');
    doneEl.classList.remove('hidden');
  });

  // Hapus RSVP
  document.getElementById('btn-delete-rsvp').addEventListener('click', async () => {
    const confirmed = await showConfirmModal();
    if (!confirmed) return;

    const btnDel = document.getElementById('btn-delete-rsvp');
    const btnEdt = document.getElementById('btn-edit-rsvp');
    btnDel.disabled = btnEdt.disabled = true;
    btnDel.textContent = 'Menghapus...';

    const { data, error } = await db.rpc('guest_delete_rsvp', { p_id: guestId });
    if (error || data?.status !== 'success') {
      showToast(data?.message || 'Gagal menghapus RSVP.', true);
      btnDel.disabled = btnEdt.disabled = false;
      btnDel.textContent = 'Hapus';
    } else {
      showToast(data.message);
      currentGuestData.pesan = '';
      currentGuestData.kehadiran = '';
      isEditMode = false;

      btnDel.disabled = btnEdt.disabled = false;
      btnDel.textContent = 'Hapus';
      doneEl.classList.add('hidden');
      document.getElementById('edit-mode-banner').classList.add('hidden');
      document.getElementById('btn-cancel-edit').classList.add('hidden');
      document.getElementById('btn-submit-rsvp').textContent = 'Kirim Konfirmasi';
      inputNama.value = currentGuestData.nama_tamu;
      selectKehadiran.value = 'Hadir';
      textareaPesan.value = '';
      formEl.classList.remove('hidden');
      loadRsvpList();
    }
  });

  // 1. Cek ID Tamu
  async function checkGuestId() {
    const coverGuestNameEl = document.getElementById('cover-nama-tamu');
    if (!guestId) {
      loadingEl.classList.add('hidden');
      invalidReasonEl.textContent = 'Semoga Allah Subhanahu Wa Ta’ala senantiasa melimpahkan keberkahan, kebahagiaan, serta menyatukan kami dalam keluarga yang sakinah, mawaddah, warahmah. Terima kasih atas doa dan perhatian Bapak/Ibu/Saudara/i.';
      invalidEl.classList.remove('hidden');
      return;
    }

    const { data, error } = await db
      .from('rsvp_guests')
      .select('id, nama_tamu, pesan, kehadiran')
      .eq('id', guestId.trim())
      .maybeSingle();

    loadingEl.classList.add('hidden');

    if (error || !data) {
      invalidReasonEl.textContent = 'Maaf, link undangan tidak valid atau kode ID tidak ditemukan.';
      invalidEl.classList.remove('hidden');
      return;
    }

    currentGuestData = data;
    if (coverGuestNameEl && data.nama_tamu) {
      coverGuestNameEl.textContent = data.nama_tamu;
    }
    const sudahKirim = Boolean(data.pesan || data.kehadiran);

    if (sudahKirim) {
      document.getElementById('done-nama').textContent = data.nama_tamu;
      document.getElementById('done-badge').textContent = data.kehadiran;
      document.getElementById('done-pesan').textContent = data.pesan;
      doneEl.classList.remove('hidden');
    } else {
      inputNama.value = data.nama_tamu;
      formEl.classList.remove('hidden');
    }
  }

  // 2. Muat Daftar Ucapan Publik
  async function loadRsvpList() {
    const previewContainer = rsvpSection.querySelector('#daftar-ucapan');
    const modalContainer = document.getElementById('modal-daftar-ucapan');
    const countEl = rsvpSection.querySelector('#jumlah-ucapan');
    const modalTitle = document.getElementById('wishes-modal-title');

    const { data, error } = await db
      .from('rsvp_guests')
      .select('nama_tamu, pesan, kehadiran, waktu_submit, is_edited')
      .neq('kehadiran', '')
      .order('waktu_submit', { ascending: false });

    if (error) {
      previewContainer.innerHTML = '<div class="p-4 rounded-2xl bg-sand/20 border border-espresso/10 text-center text-xs text-espresso/70">Gagal memuat daftar ucapan.</div>';
      return;
    }

    const all = data || [];
    countEl.textContent = all.length;
    modalTitle.textContent = `Semua Ucapan & Doa (${all.length})`;

    if (all.length === 0) {
      previewContainer.innerHTML = '<div class="p-4 rounded-2xl bg-sand/20 border border-espresso/10 text-center text-xs text-espresso/70">Belum ada ucapan yang masuk. Jadilah yang pertama!</div>';
      openModalBtn.classList.add('hidden');
      return;
    }

    previewContainer.innerHTML = all.slice(0, 3).map((item, i) => buildWishCardHTML(item, i, 'preview')).join('');

    if (all.length > 3) {
      modalContainer.innerHTML = all.map((item, i) => buildWishCardHTML(item, i, 'modal')).join('');
      openModalBtn.textContent = `Lihat ${all.length - 3} ucapan lainnya`;
      openModalBtn.classList.remove('hidden');
    } else {
      openModalBtn.classList.add('hidden');
    }
  }

  // 3. Submit / Edit Form
  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-submit-rsvp');
    const btnCancel = document.getElementById('btn-cancel-edit');
    btn.disabled = btnCancel.disabled = true;
    btn.textContent = isEditMode ? 'Menyimpan...' : 'Mengirim...';

    const kehadiranVal = selectKehadiran.value;
    const pesanVal = textareaPesan.value;

    const { data, error } = await db.rpc('guest_submit_rsvp', {
      p_id: guestId,
      p_kehadiran: kehadiranVal,
      p_pesan: pesanVal,
      p_is_edit: isEditMode
    });

    btn.disabled = btnCancel.disabled = false;
    btn.textContent = isEditMode ? 'Simpan Perubahan' : 'Kirim Konfirmasi';

    if (error || data?.status !== 'success') {
      showToast(data?.message || 'Terjadi kesalahan saat menyimpan.', true);
    } else {
      showToast(data.message);
      currentGuestData = { ...currentGuestData, kehadiran: kehadiranVal, pesan: pesanVal.trim() };
      isEditMode = false;

      formEl.classList.add('hidden');
      document.getElementById('done-nama').textContent = currentGuestData.nama_tamu;
      document.getElementById('done-badge').textContent = currentGuestData.kehadiran;
      document.getElementById('done-pesan').textContent = currentGuestData.pesan;
      doneEl.classList.remove('hidden');
      loadRsvpList();
    }
  });

  checkGuestId();
  loadRsvpList();
})();
