const bgMusic = document.getElementById("bg-music");
const btnMusic = document.getElementById("btn-music");
const iconPlay = document.getElementById("icon-play");
const iconMute = document.getElementById("icon-mute");
let sedangDiputar = false;

// 1. Dijalankan saat tombol "Buka Undangan" ditekan
function bukaUndangan() {
  // Scroll halus ke section opening
  document.getElementById("opening").scrollIntoView({ behavior: "smooth" });

  // Munculkan tombol musik melayang
  btnMusic.classList.remove("hidden");

  // Mulai putar musik
  bgMusic
    .play()
    .then(() => {
      sedangDiputar = true;
      iconPlay.classList.remove("hidden");
      iconMute.classList.add("hidden");
    })
    .catch((err) => {
      console.log("Audio gagal diputar otomatis:", err);
    });
}

// 2. Dijalankan saat tombol melayang di pojok diklik (Pause / Play)
function toggleMusik() {
  if (sedangDiputar) {
    bgMusic.pause();
    sedangDiputar = false;
    iconPlay.classList.add("hidden");
    iconMute.classList.remove("hidden");
  } else {
    bgMusic.play();
    sedangDiputar = true;
    iconPlay.classList.remove("hidden");
    iconMute.classList.add("hidden");
  }
}

function salinTeks(elementId, tombol) {
  const nomorRekening = document.getElementById(elementId).textContent.trim();

  // Fungsi untuk mengubah tampilan tombol setelah berhasil
  function tampilkanBerhasil() {
    const spanTeks = tombol.querySelector("span");
    const teksAsli = spanTeks.textContent;
    spanTeks.textContent = "Berhasil Disalin!";

    // Ganti warna latar dan teks secara bergantian
    tombol.classList.remove("text-espresso");
    tombol.classList.add("bg-espresso", "text-cream");

    setTimeout(() => {
      spanTeks.textContent = teksAsli;
      tombol.classList.remove("bg-espresso", "text-cream");
      tombol.classList.add("text-espresso");
    }, 2000);
  }

  // Metode cadangan (bekerja di file://, HTTP, dan In-App Browser HP)
  function salinCadangan(teks) {
    const textarea = document.createElement("textarea");
    textarea.value = teks;
    // Mencegah layar HP auto-zoom atau melompat saat elemen dibuat
    textarea.style.position = "fixed";
    textarea.style.top = "0";
    textarea.style.left = "0";
    textarea.style.opacity = "0";
    textarea.setAttribute("readonly", "");

    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, 99999); // Khusus untuk iOS / iPhone

    try {
      const berhasil = document.execCommand("copy");
      if (berhasil) {
        tampilkanBerhasil();
      } else {
        alert("Gagal menyalin otomatis. Silakan salin manual: " + teks);
      }
    } catch (err) {
      alert("Silakan salin manual: " + teks);
    }

    document.body.removeChild(textarea);
  }

  // Cek apakah HTTPS / Clipboard API tersedia
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard
      .writeText(nomorRekening)
      .then(tampilkanBerhasil)
      .catch(() => salinCadangan(nomorRekening));
  } else {
    salinCadangan(nomorRekening);
  }
}

// scripts puzzle
document.addEventListener("DOMContentLoaded", function () {
  const cards = document.querySelectorAll("#adab-puzzle-grid [data-adab-card]");
  const statusEl = document.getElementById("adab-puzzle-status");
  const toggleBtn = document.getElementById("adab-toggle-all-btn");

  function updatePuzzleProgress() {
    const flippedCount = document.querySelectorAll(
      "#adab-puzzle-grid [data-adab-card].is-flipped",
    ).length;

    if (statusEl) {
      statusEl.textContent =
        flippedCount === cards.length
          ? "Gambar utuh lengkap! Ketuk kartu lagi untuk melihat teks adab."
          : `${flippedCount} / ${cards.length} potongan gambar terbuka`;
    }

    if (toggleBtn) {
      toggleBtn.textContent =
        flippedCount === cards.length
          ? "Tutup Semua Gambar"
          : "Buka Semua Gambar";
    }
  }

  cards.forEach((card) => {
    card.addEventListener("click", function () {
      card.classList.toggle("is-flipped");
      updatePuzzleProgress();
    });
  });

  if (toggleBtn) {
    toggleBtn.addEventListener("click", function () {
      const allFlipped =
        cards.length > 0 &&
        Array.from(cards).every((card) =>
          card.classList.contains("is-flipped"),
        );

      cards.forEach((card) => {
        card.classList.toggle("is-flipped", !allFlipped);
      });

      updatePuzzleProgress();
    });
  }
});
