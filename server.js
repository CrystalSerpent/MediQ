require('dotenv').config();
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const bcrypt = require('bcryptjs');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const db = require('./db');

// ---------- Penyimpanan sesi di MySQL (login tetap ada walau server di-restart) ----------
const BUAT_TABEL_SESI = `CREATE TABLE IF NOT EXISTS sessions (
  sid     VARCHAR(128) NOT NULL PRIMARY KEY,
  data    MEDIUMTEXT   NOT NULL,
  expires BIGINT       NOT NULL,
  KEY idx_sessions_expires (expires)
)`;
const MASA_SESI = 7 * 24 * 60 * 60 * 1000; // 7 hari sejak aktivitas terakhir

class PenyimpananSesi extends session.Store {
  constructor(pool) {
    super();
    this.pool = pool;
    this.siapkan();
    // Bersihkan sesi kedaluwarsa tiap 15 menit
    setInterval(() => {
      this.pool.query('DELETE FROM sessions WHERE expires < ?', [Date.now()]).catch(() => {});
    }, 15 * 60 * 1000).unref();
  }

  siapkan() {
    this.pool.query(BUAT_TABEL_SESI).catch((err) => {
      console.error('Gagal menyiapkan tabel sesi (pastikan MySQL menyala):', err.message);
    });
  }

  // Jalankan query; kalau tabel belum ada, buat dulu lalu ulangi sekali
  async jalankan(sql, params) {
    try {
      return await this.pool.query(sql, params);
    } catch (err) {
      if (err.code === 'ER_NO_SUCH_TABLE') {
        await this.pool.query(BUAT_TABEL_SESI);
        return this.pool.query(sql, params);
      }
      throw err;
    }
  }

  kedaluwarsa(sess) {
    const exp = sess && sess.cookie && sess.cookie.expires ? new Date(sess.cookie.expires).getTime() : NaN;
    return Number.isNaN(exp) ? Date.now() + MASA_SESI : exp;
  }

  async ambil(sid) {
    const [rows] = await this.jalankan('SELECT data, expires FROM sessions WHERE sid = ?', [sid]);
    if (rows.length === 0 || Number(rows[0].expires) < Date.now()) return null;
    return JSON.parse(rows[0].data);
  }

  get(sid, cb) {
    this.ambil(sid).then((sess) => cb(null, sess), (err) => cb(err));
  }

  set(sid, sess, cb) {
    this.jalankan(
      `INSERT INTO sessions (sid, data, expires) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE data = VALUES(data), expires = VALUES(expires)`,
      [sid, JSON.stringify(sess), this.kedaluwarsa(sess)]
    ).then(() => cb && cb(null), (err) => cb && cb(err));
  }

  touch(sid, sess, cb) {
    this.jalankan('UPDATE sessions SET expires = ? WHERE sid = ?', [this.kedaluwarsa(sess), sid])
      .then(() => cb && cb(null), (err) => cb && cb(err));
  }

  destroy(sid, cb) {
    this.jalankan('DELETE FROM sessions WHERE sid = ?', [sid])
      .then(() => cb && cb(null), (err) => cb && cb(err));
  }
}
// ---------- Akhir penyimpanan sesi ----------

const app = express();
const berkas = express.static('public', { index: false });

app.use(express.json());

// File non-HTML (css, gambar) disajikan langsung tanpa memuat sesi
app.use((req, res, next) => (req.path.endsWith('.html') ? next() : berkas(req, res, next)));

app.use(session({
  store: new PenyimpananSesi(db),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true, // masa berlaku diperpanjang setiap kali pengguna aktif
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: MASA_SESI },
}));
app.use(passport.initialize());
app.use(passport.session());

// ---------- Halaman utama: wajib login dulu ----------
app.get('/', (req, res) => {
  if (!req.isAuthenticated()) return res.redirect('/login.html');
  res.sendFile(__dirname + '/public/landing.html');
});
app.get('/landing.html', (req, res) => res.redirect('/'));
// Yang sudah login tidak perlu melihat halaman masuk atau daftar lagi
app.get(['/login.html', '/index.html'], (req, res, next) => {
  if (req.isAuthenticated()) return res.redirect('/');
  next();
});
app.use(berkas); // halaman HTML lainnya

// ---------- Konfigurasi login Google ----------
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.GOOGLE_CALLBACK_URL,
}, async (accessToken, refreshToken, profile, done) => {
  try {
    const googleId = profile.id;
    const name = profile.displayName;
    const email = profile.emails[0].value;
    const photo = profile.photos && profile.photos[0] ? profile.photos[0].value : null;

    const [rows] = await db.query('SELECT * FROM users WHERE google_id = ?', [googleId]);
    if (rows.length > 0) return done(null, rows[0]);

    // Email ini sudah dipakai mendaftar lewat form manual: sambungkan ke akun Google ini.
    // Kata sandi lama dihapus supaya orang lain yang lebih dulu memakai email ini
    // tidak bisa tetap masuk dengan kata sandinya.
    const [sama] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (sama.length > 0) {
      await db.query(
        'UPDATE users SET google_id = ?, photo = COALESCE(photo, ?), password_hash = NULL WHERE id = ?',
        [googleId, photo, sama[0].id]
      );
      const [gabung] = await db.query('SELECT * FROM users WHERE id = ?', [sama[0].id]);
      return done(null, gabung[0]);
    }

    const [result] = await db.query(
      'INSERT INTO users (google_id, name, email, photo) VALUES (?, ?, ?, ?)',
      [googleId, name, email, photo]
    );
    const [newUser] = await db.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
    return done(null, newUser[0]);
  } catch (err) {
    return done(err);
  }
}));

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [id]);
    done(null, rows[0] && rows[0].status !== 'nonaktif' ? rows[0] : false);
  } catch (err) {
    done(err);
  }
});

// Untuk halaman: kalau belum login, arahkan ke beranda
function harusLogin(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.redirect('/login.html');
}

// Untuk API: kalau belum login, balas pesan 401
function harusLoginApi(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.status(401).json({ pesan: 'Silakan login dulu' });
}


// Hanya untuk petugas (role = admin)
function harusAdmin(req, res, next) {
  if (req.isAuthenticated() && req.user.role === 'admin') return next();
  res.redirect('/login.html');
}
function harusAdminApi(req, res, next) {
  if (req.isAuthenticated() && req.user.role === 'admin') return next();
  res.status(403).json({ pesan: 'Hanya untuk petugas klinik.' });
}

// ---------- Route login ----------
app.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

app.get('/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/login.html?error=gagal' }),
  (req, res) => {
    if (req.user.status === 'nonaktif') {
      return req.logout(() => res.redirect('/login.html?error=nonaktif'));
    }
    res.redirect('/');
  }
);

// ---------- Daftar & masuk dengan email + kata sandi ----------

// Pembatas sederhana: maksimal 20 percobaan per 15 menit untuk tiap alamat IP
const percobaan = new Map();
function batasi(req, res, next) {
  const sekarang = Date.now();
  const catatan = (percobaan.get(req.ip) || []).filter((t) => sekarang - t < 15 * 60 * 1000);
  if (catatan.length >= 20) {
    return res.status(429).json({ pesan: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' });
  }
  catatan.push(sekarang);
  percobaan.set(req.ip, catatan);
  next();
}

app.post('/auth/daftar', batasi, async (req, res) => {
  try {
    const nama = String(req.body.nama || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const konfirmasi = String(req.body.konfirmasi || '');
    const polaEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (nama.length < 2 || nama.length > 100) {
      return res.status(400).json({ pesan: 'Nama lengkap wajib diisi (2 sampai 100 huruf).' });
    }
    if (!polaEmail.test(email) || email.length > 100) {
      return res.status(400).json({ pesan: 'Format email tidak valid.' });
    }
    if (password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ pesan: 'Kata sandi harus 8 sampai 72 karakter.' });
    }
    if (password !== konfirmasi) {
      return res.status(400).json({ pesan: 'Konfirmasi kata sandi tidak sama.' });
    }
    if (req.body.setuju !== true) {
      return res.status(400).json({ pesan: 'Kamu perlu menyetujui Syarat dan Ketentuan.' });
    }

    const [ada] = await db.query('SELECT id, password_hash FROM users WHERE email = ?', [email]);
    if (ada.length > 0) {
      return res.status(409).json({
        pesan: ada[0].password_hash
          ? 'Email ini sudah terdaftar. Silakan masuk.'
          : 'Email ini sudah terdaftar lewat Google. Gunakan tombol Lanjutkan dengan Google.',
      });
    }

    const hash = await bcrypt.hash(password, 10);
    const [hasil] = await db.query(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [nama, email, hash]
    );
    const [baru] = await db.query('SELECT * FROM users WHERE id = ?', [hasil.insertId]);

    req.login(baru[0], (err) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ pesan: 'Akun dibuat, tapi gagal masuk otomatis. Silakan masuk manual.' });
      }
      res.json({ redirect: '/' });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal membuat akun. Coba lagi.' });
  }
});

app.post('/auth/login', batasi, async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    const user = rows[0];
    const cocok = user && user.password_hash ? await bcrypt.compare(password, user.password_hash) : false;

    if (!cocok) {
      return res.status(401).json({
        pesan: 'Email atau kata sandi salah. Kalau dulu mendaftar lewat Google, gunakan tombol Google.',
      });
    }

    if (user.status === 'nonaktif') {
      return res.status(403).json({
        pesan: 'Akun Anda dinonaktifkan. Hubungi petugas klinik untuk mengaktifkannya kembali.',
      });
    }

    req.login(user, (err) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ pesan: 'Gagal masuk. Coba lagi.' });
      }
      res.json({ redirect: '/' });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal masuk. Coba lagi.' });
  }
});

app.get('/dashboard', harusLogin, (req, res) => {
  res.sendFile(__dirname + '/public/dashboard.html');
});

app.get('/api/me', harusLoginApi, (req, res) => {
  const { id, name, email, photo, role } = req.user;
  res.json({ id, name, email, photo, role });
});

app.get('/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    res.redirect('/');
  });
});

// ---------- Route antrean ----------

// Daftar poli untuk pilihan di dashboard
app.get('/api/poli', harusLoginApi, async (req, res) => {
  const [rows] = await db.query('SELECT id, nama, kode FROM poli WHERE aktif = 1 ORDER BY kode');
  res.json(rows);
});

// Ambil nomor antrean baru
app.post('/api/antrean', harusLoginApi, async (req, res) => {
  try {
    const poliId = req.body.poli_id;

    const [poliAda] = await db.query('SELECT id FROM poli WHERE id = ? AND aktif = 1', [poliId]);
    if (poliAda.length === 0) {
      return res.status(400).json({ pesan: 'Poli tidak tersedia.' });
    }

    // Satu pasien hanya boleh punya satu antrean aktif per hari
    const [aktif] = await db.query(
      `SELECT id FROM antrean
       WHERE user_id = ? AND tanggal = CURDATE() AND status IN ('menunggu','dipanggil','dilewati')`,
      [req.user.id]
    );
    if (aktif.length > 0) {
      return res.status(400).json({ pesan: 'Kamu masih punya antrean aktif hari ini.' });
    }

    // Cek dokter libur / kuota habis (kalau poli ini sudah punya data dokter)
    const [[info]] = await db.query(
      `SELECT (d.libur = 1 OR j.jam_mulai IS NULL OR EXISTS (SELECT 1 FROM libur_dokter l WHERE l.dokter_id = d.id AND l.tanggal = CURDATE())) AS libur, d.kuota,
         (SELECT COUNT(*) FROM antrean
            WHERE poli_id = d.poli_id AND tanggal = CURDATE() AND status <> 'batal') AS terpakai
       FROM dokter d
       LEFT JOIN jadwal_dokter j ON j.dokter_id = d.id AND j.hari = WEEKDAY(CURDATE()) + 1
       WHERE d.poli_id = ?`,
      [poliId]
    );
    if (info) {
      if (info.libur) {
        return res.status(400).json({ pesan: 'Dokter poli ini sedang libur.' });
      }
      if (info.terpakai >= info.kuota) {
        return res.status(400).json({ pesan: 'Kuota poli ini sudah habis.' });
      }
    }

    // Nomor berikutnya = nomor terakhir hari ini di poli itu + 1
    const [[{ terakhir }]] = await db.query(
      'SELECT COALESCE(MAX(nomor), 0) AS terakhir FROM antrean WHERE poli_id = ? AND tanggal = CURDATE()',
      [poliId]
    );

    await db.query(
      'INSERT INTO antrean (user_id, poli_id, tanggal, nomor) VALUES (?, ?, CURDATE(), ?)',
      [req.user.id, poliId, terakhir + 1]
    );
    res.json({ pesan: 'Nomor antrean berhasil diambil.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal mengambil nomor. Coba lagi.' });
  }
});

// Lihat antrean aktif milik saya hari ini (null kalau belum ada)
app.get('/api/antrean/saya', harusLoginApi, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT a.id, a.nomor, a.status, p.nama AS poli, p.kode,
         (SELECT MAX(nomor) FROM antrean
            WHERE poli_id = a.poli_id AND tanggal = a.tanggal AND status = 'dipanggil') AS dipanggil,
         (SELECT COUNT(*) FROM antrean
            WHERE poli_id = a.poli_id AND tanggal = a.tanggal
              AND status = 'menunggu' AND nomor < a.nomor) AS sisa
       FROM antrean a
       JOIN poli p ON p.id = a.poli_id
       WHERE a.user_id = ? AND a.tanggal = CURDATE() AND a.status IN ('menunggu','dipanggil','dilewati')
       ORDER BY a.id DESC LIMIT 1`,
      [req.user.id]
    );
    res.json(rows[0] || null);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat antrean.' });
  }
});

// Riwayat antrean milik saya (terbaru dulu)
app.get('/api/antrean/riwayat', harusLoginApi, async (req, res) => {
  try {
    const batas = Math.min(Math.max(parseInt(req.query.batas, 10) || 10, 1), 100);
    const [rows] = await db.query(
      `SELECT a.id, a.nomor, a.status, p.kode, p.nama AS poli,
              DATE_FORMAT(a.tanggal, '%Y-%m-%d') AS tanggal
       FROM antrean a
       JOIN poli p ON p.id = a.poli_id
       WHERE a.user_id = ?
       ORDER BY a.tanggal DESC, a.id DESC
       LIMIT ?`,
      [req.user.id, batas + 1]
    );
    res.json({ data: rows.slice(0, batas), ada_lagi: rows.length > batas });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat riwayat.' });
  }
});

// Batalkan antrean (hanya yang masih menunggu)
app.post('/api/antrean/:id/batal', harusLoginApi, async (req, res) => {
  await db.query(
    `UPDATE antrean SET status = 'batal' WHERE id = ? AND user_id = ? AND status IN ('menunggu','dilewati')`,
    [req.params.id, req.user.id]
  );
  res.json({ pesan: 'Antrean dibatalkan.' });
});

// ---------- Cek status antrean (publik, tanpa login, tanpa data pribadi) ----------
app.get('/api/cek', async (req, res) => {
  try {
    const cocok = /^([A-Za-z])-?(\d{1,3})$/.exec((req.query.nomor || '').trim());
    if (!cocok) {
      return res.status(400).json({ pesan: 'Format nomor tidak valid. Contoh: A-015' });
    }
    const kode = cocok[1].toUpperCase();
    const nomor = parseInt(cocok[2], 10);

    const [rows] = await db.query(
      `SELECT a.nomor, a.status, p.nama AS poli, p.kode,
         (SELECT MAX(nomor) FROM antrean
            WHERE poli_id = a.poli_id AND tanggal = a.tanggal AND status = 'dipanggil') AS dipanggil,
         (SELECT COUNT(*) FROM antrean
            WHERE poli_id = a.poli_id AND tanggal = a.tanggal
              AND status = 'menunggu' AND nomor < a.nomor) AS sisa
       FROM antrean a
       JOIN poli p ON p.id = a.poli_id
       WHERE p.kode = ? AND a.nomor = ? AND a.tanggal = CURDATE()
       LIMIT 1`,
      [kode, nomor]
    );
    if (rows.length === 0) {
      return res.status(404).json({ pesan: 'Nomor tidak ditemukan untuk hari ini.' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memeriksa nomor. Coba lagi.' });
  }
});

// ---------- Jadwal poli & dokter + sisa kuota (publik) ----------
app.get('/api/poli-dokter', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.id, p.kode, p.nama AS poli, d.nama AS dokter,
              TIME_FORMAT(j.jam_mulai, '%H.%i') AS mulai,
              TIME_FORMAT(j.jam_selesai, '%H.%i') AS selesai,
              d.kuota,
              (d.libur = 1 OR j.jam_mulai IS NULL OR EXISTS (SELECT 1 FROM libur_dokter l WHERE l.dokter_id = d.id AND l.tanggal = CURDATE())) AS libur,
              (SELECT COUNT(*) FROM antrean
                 WHERE poli_id = p.id AND tanggal = CURDATE() AND status <> 'batal') AS terpakai
       FROM poli p
       JOIN dokter d ON d.poli_id = p.id
       LEFT JOIN jadwal_dokter j ON j.dokter_id = d.id AND j.hari = WEEKDAY(CURDATE()) + 1
       WHERE p.aktif = 1
       ORDER BY p.kode`
    );
    const hasil = rows.map((r) => {
      const sisa = Math.max(r.kuota - r.terpakai, 0);
      let status = 'tersedia';
      if (r.libur) status = 'libur';
      else if (sisa <= 0) status = 'penuh';
      else if (sisa / r.kuota <= 0.2) status = 'hampir';
      return {
        id: r.id, kode: r.kode, poli: r.poli, dokter: r.dokter,
        mulai: r.mulai, selesai: r.selesai, kuota: r.kuota, sisa, status,
      };
    });
    res.json(hasil);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat jadwal.' });
  }
});

// ---------- Route admin (petugas klinik) ----------

app.get('/admin', harusAdmin, (req, res) => {
  res.sendFile(__dirname + '/public/admin.html');
});

// Daftar antrean hari ini untuk satu poli
app.get('/api/admin/antrean', harusAdminApi, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT a.id, a.nomor, a.status, a.sumber, p.kode,
              COALESCE(u.name, a.nama_walkin, 'Tanpa nama') AS pasien,
              TIME_FORMAT(a.created_at, '%H.%i') AS jam_ambil
       FROM antrean a
       JOIN poli p ON p.id = a.poli_id
       LEFT JOIN users u ON u.id = a.user_id
       WHERE a.poli_id = ? AND a.tanggal = CURDATE()
       ORDER BY a.nomor`,
      [req.query.poli_id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat antrean.' });
  }
});

// Panggil nomor berikutnya (pasien yang sedang dipanggil harus diselesaikan atau dilewati dulu)
app.post('/api/admin/panggil', harusAdminApi, async (req, res) => {
  try {
    const poliId = req.body.poli_id;

    const [berikut] = await db.query(
      `SELECT id FROM antrean
       WHERE poli_id = ? AND tanggal = CURDATE() AND status = 'menunggu'
       ORDER BY nomor LIMIT 1`,
      [poliId]
    );
    if (berikut.length === 0) {
      return res.status(400).json({ pesan: 'Tidak ada antrean yang menunggu.' });
    }

    const [sedang] = await db.query(
      `SELECT id FROM antrean WHERE poli_id = ? AND tanggal = CURDATE() AND status = 'dipanggil'`,
      [poliId]
    );
    if (sedang.length > 0) {
      return res.status(400).json({ pesan: 'Tandai Selesai atau Lewati dulu pasien yang sedang dipanggil.' });
    }
    await db.query(`UPDATE antrean SET status = 'dipanggil' WHERE id = ?`, [berikut[0].id]);
    res.json({ pesan: 'Berhasil memanggil.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memanggil antrean.' });
  }
});

// Tandai pasien yang sedang dipanggil sebagai selesai
app.post('/api/admin/selesai', harusAdminApi, async (req, res) => {
  try {
    await db.query(
      `UPDATE antrean SET status = 'selesai'
       WHERE poli_id = ? AND tanggal = CURDATE() AND status = 'dipanggil'`,
      [req.body.poli_id]
    );
    res.json({ pesan: 'Selesai.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menyimpan.' });
  }
});

// Lewati pasien yang sedang dipanggil (belum hadir)
app.post('/api/admin/lewati', harusAdminApi, async (req, res) => {
  try {
    await db.query(
      `UPDATE antrean SET status = 'dilewati'
       WHERE poli_id = ? AND tanggal = CURDATE() AND status = 'dipanggil'`,
      [req.body.poli_id]
    );
    res.json({ pesan: 'Nomor dilewati.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menyimpan.' });
  }
});

// Panggil lagi nomor yang tadi dilewati
app.post('/api/admin/panggil-ulang', harusAdminApi, async (req, res) => {
  try {
    const [target] = await db.query(
      `SELECT poli_id FROM antrean WHERE id = ? AND tanggal = CURDATE() AND status = 'dilewati'`,
      [req.body.id]
    );
    if (target.length === 0) {
      return res.status(404).json({ pesan: 'Antrean tidak ditemukan.' });
    }
    const [sedang] = await db.query(
      `SELECT id FROM antrean WHERE poli_id = ? AND tanggal = CURDATE() AND status = 'dipanggil'`,
      [target[0].poli_id]
    );
    if (sedang.length > 0) {
      return res.status(400).json({ pesan: 'Selesaikan atau lewati dulu pasien yang sedang dipanggil.' });
    }
    await db.query(`UPDATE antrean SET status = 'dipanggil' WHERE id = ?`, [req.body.id]);
    res.json({ pesan: 'Berhasil memanggil ulang.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memanggil ulang.' });
  }
});

// ---------- Jadwal dokter (admin) ----------

const NAMA_HARI = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const POLA_JAM = /^([01]\d|2[0-3]):[0-5]\d$/;

// Periksa jadwal mingguan dari dialog: { 1: {mulai, selesai} atau null (libur), ..., 6: ... }
function periksaJadwal(hari) {
  if (!hari || typeof hari !== 'object') return { galat: 'Data jadwal tidak valid.' };
  const hasil = {};
  for (let h = 1; h <= 6; h++) {
    const j = hari[h];
    if (j === null || j === undefined) { hasil[h] = null; continue; }
    const mulai = String(j.mulai || '');
    const selesai = String(j.selesai || '');
    if (!POLA_JAM.test(mulai) || !POLA_JAM.test(selesai)) {
      return { galat: 'Format jam hari ' + NAMA_HARI[h] + ' tidak valid.' };
    }
    if (mulai >= selesai) {
      return { galat: 'Jam selesai hari ' + NAMA_HARI[h] + ' harus lebih besar dari jam mulai.' };
    }
    hasil[h] = { mulai, selesai };
  }
  return { hasil };
}

app.get('/admin/dokter', harusAdmin, (req, res) => {
  res.sendFile(__dirname + '/public/admin-dokter.html');
});

// Jadwal mingguan dan kuota semua dokter
app.get('/api/admin/jadwal', harusAdminApi, async (req, res) => {
  try {
    const [dokter] = await db.query(
      `SELECT d.id, d.nama, d.kuota, p.kode, p.nama AS poli,
         (SELECT COUNT(*) FROM antrean
            WHERE poli_id = d.poli_id AND tanggal = CURDATE() AND status <> 'batal') AS terpakai,
         EXISTS (SELECT 1 FROM libur_dokter l WHERE l.dokter_id = d.id AND l.tanggal = CURDATE()) AS libur_hari_ini
       FROM dokter d
       JOIN poli p ON p.id = d.poli_id
       WHERE p.aktif = 1
       ORDER BY p.kode`
    );
    const [jadwal] = await db.query(
      `SELECT dokter_id, hari,
              TIME_FORMAT(jam_mulai, '%H:%i') AS mulai,
              TIME_FORMAT(jam_selesai, '%H:%i') AS selesai
       FROM jadwal_dokter
       WHERE jam_mulai IS NOT NULL`
    );
    const [[{ hari }]] = await db.query('SELECT WEEKDAY(CURDATE()) + 1 AS hari');

    const hasil = dokter.map((d) => {
      const mingguan = {};
      for (let h = 1; h <= 6; h++) mingguan[h] = null;
      jadwal
        .filter((j) => j.dokter_id === d.id && j.hari >= 1 && j.hari <= 6)
        .forEach((j) => { mingguan[j.hari] = { mulai: j.mulai, selesai: j.selesai }; });
      return { id: d.id, nama: d.nama, poli: d.poli, kode: d.kode, kuota: d.kuota, terpakai: d.terpakai, libur_hari_ini: !!d.libur_hari_ini, jadwal: mingguan };
    });
    res.json({ hari_ini: hari, dokter: hasil });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat jadwal dokter.' });
  }
});

// Simpan jadwal mingguan satu dokter
app.post('/api/admin/jadwal/:id', harusAdminApi, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [ada] = await db.query('SELECT id FROM dokter WHERE id = ?', [id]);
    if (ada.length === 0) return res.status(404).json({ pesan: 'Data dokter tidak ditemukan.' });

    const { hasil, galat } = periksaJadwal(req.body.hari);
    if (galat) return res.status(400).json({ pesan: galat });

    const [lama] = await db.query(
      `SELECT hari, TIME_FORMAT(jam_mulai, '%H:%i') AS mulai, TIME_FORMAT(jam_selesai, '%H:%i') AS selesai
       FROM jadwal_dokter WHERE dokter_id = ? AND jam_mulai IS NOT NULL`,
      [id]
    );
    const sebelum = {};
    for (let h = 1; h <= 6; h++) sebelum[h] = null;
    lama.forEach((j) => {
      if (j.hari >= 1 && j.hari <= 6) sebelum[j.hari] = { mulai: j.mulai, selesai: j.selesai };
    });

    if (JSON.stringify(sebelum) === JSON.stringify(hasil)) {
      return res.json({ pesan: 'Tidak ada perubahan jadwal.', berubah: false });
    }

    const baris = [];
    for (let h = 1; h <= 6; h++) {
      const j = hasil[h];
      baris.push([id, h, j ? j.mulai + ':00' : null, j ? j.selesai + ':00' : null]);
    }
    await db.query(
      `INSERT INTO jadwal_dokter (dokter_id, hari, jam_mulai, jam_selesai) VALUES ?
       ON DUPLICATE KEY UPDATE jam_mulai = VALUES(jam_mulai), jam_selesai = VALUES(jam_selesai)`,
      [baris]
    );
    await db.query(
      `INSERT INTO riwayat_jadwal (dokter_id, admin_id, jenis, detail) VALUES (?, ?, 'jadwal', ?)`,
      [id, req.user.id, JSON.stringify({ sebelum, sesudah: hasil })]
    );
    res.json({ pesan: 'Jadwal berhasil disimpan.', berubah: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menyimpan jadwal.' });
  }
});

// Ubah kuota harian satu dokter
app.post('/api/admin/kuota/:id', harusAdminApi, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const kuota = Number(req.body.kuota);
    if (!Number.isInteger(kuota) || kuota < 1 || kuota > 500) {
      return res.status(400).json({ pesan: 'Kuota harus angka bulat antara 1 dan 500.' });
    }
    const [ada] = await db.query('SELECT kuota FROM dokter WHERE id = ?', [id]);
    if (ada.length === 0) return res.status(404).json({ pesan: 'Data dokter tidak ditemukan.' });

    if (ada[0].kuota === kuota) {
      return res.json({ pesan: 'Tidak ada perubahan kuota.', berubah: false });
    }
    await db.query('UPDATE dokter SET kuota = ? WHERE id = ?', [kuota, id]);
    await db.query(
      `INSERT INTO riwayat_jadwal (dokter_id, admin_id, jenis, detail) VALUES (?, ?, 'kuota', ?)`,
      [id, req.user.id, JSON.stringify({ sebelum: ada[0].kuota, sesudah: kuota })]
    );
    res.json({ pesan: 'Kuota berhasil disimpan.', berubah: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menyimpan kuota.' });
  }
});

// Riwayat perubahan jadwal dan kuota (terbaru dulu)
app.get('/api/admin/riwayat-jadwal', harusAdminApi, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT r.id, r.jenis, r.detail,
              DATE_FORMAT(r.created_at, '%Y-%m-%d %H:%i:%s') AS waktu,
              d.nama AS dokter, p.nama AS poli, COALESCE(u.name, 'Admin') AS oleh
       FROM riwayat_jadwal r
       JOIN dokter d ON d.id = r.dokter_id
       JOIN poli p ON p.id = d.poli_id
       LEFT JOIN users u ON u.id = r.admin_id
       ORDER BY r.id DESC
       LIMIT 50`
    );
    const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM riwayat_jadwal');
    res.json({ total, data: rows.map((r) => ({ ...r, detail: JSON.parse(r.detail) })) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat riwayat.' });
  }
});

// Jumlah pasien yang menunggu per poli (untuk angka di tab)
app.get('/api/admin/ringkasan', harusAdminApi, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT poli_id, COUNT(*) AS menunggu
       FROM antrean
       WHERE tanggal = CURDATE() AND status = 'menunggu'
       GROUP BY poli_id`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat ringkasan.' });
  }
});

// Daftarkan pasien walk-in (datang langsung, tanpa akun)
app.post('/api/admin/walkin', harusAdminApi, async (req, res) => {
  try {
    const poliId = parseInt(req.body.poli_id, 10);
    const nama = String(req.body.nama || '').trim();

    if (!poliId) return res.status(400).json({ pesan: 'Pilih poli dulu.' });
    if (nama.length < 2 || nama.length > 100) {
      return res.status(400).json({ pesan: 'Nama pasien wajib diisi (2 sampai 100 huruf).' });
    }

    const [poli] = await db.query('SELECT kode FROM poli WHERE id = ? AND aktif = 1', [poliId]);
    if (poli.length === 0) return res.status(404).json({ pesan: 'Poli tidak ditemukan.' });

    const [[info]] = await db.query(
      `SELECT (d.libur = 1 OR j.jam_mulai IS NULL OR EXISTS (SELECT 1 FROM libur_dokter l WHERE l.dokter_id = d.id AND l.tanggal = CURDATE())) AS libur, d.kuota,
         (SELECT COUNT(*) FROM antrean
            WHERE poli_id = d.poli_id AND tanggal = CURDATE() AND status <> 'batal') AS terpakai
       FROM dokter d
       LEFT JOIN jadwal_dokter j ON j.dokter_id = d.id AND j.hari = WEEKDAY(CURDATE()) + 1
       WHERE d.poli_id = ?`,
      [poliId]
    );
    if (info) {
      if (info.libur) return res.status(400).json({ pesan: 'Dokter poli ini sedang libur.' });
      if (info.terpakai >= info.kuota) return res.status(400).json({ pesan: 'Kuota poli ini sudah habis.' });
    }

    const [[{ terakhir }]] = await db.query(
      'SELECT COALESCE(MAX(nomor), 0) AS terakhir FROM antrean WHERE poli_id = ? AND tanggal = CURDATE()',
      [poliId]
    );
    const nomor = terakhir + 1;
    await db.query(
      `INSERT INTO antrean (user_id, poli_id, tanggal, nomor, sumber, nama_walkin)
       VALUES (NULL, ?, CURDATE(), ?, 'walkin', ?)`,
      [poliId, nomor, nama]
    );
    res.json({ pesan: 'Walk-in terdaftar.', nomor: poli[0].kode + '-' + String(nomor).padStart(3, '0') });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal mendaftarkan walk-in. Coba lagi.' });
  }
});

// Petugas membatalkan antrean pasien
app.post('/api/admin/batalkan', harusAdminApi, async (req, res) => {
  try {
    await db.query(
      `UPDATE antrean SET status = 'batal'
       WHERE id = ? AND tanggal = CURDATE() AND status IN ('menunggu','dilewati')`,
      [req.body.id]
    );
    res.json({ pesan: 'Antrean dibatalkan.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal membatalkan antrean.' });
  }
});

// ---------- Profil & pengaturan akun ----------

app.get('/profil', harusLogin, (req, res) => {
  res.sendFile(__dirname + '/public/profil.html');
});
app.get('/pengaturan', harusLogin, (req, res) => res.redirect('/profil#pengaturan'));

// Data profil + 3 antrean terakhir
app.get('/api/profil', harusLoginApi, async (req, res) => {
  try {
    const [[akun]] = await db.query(
      `SELECT name, email, telepon, role, status,
              DATE_FORMAT(created_at, '%Y-%m-%d') AS bergabung,
              (password_hash IS NOT NULL) AS punya_password
       FROM users WHERE id = ?`,
      [req.user.id]
    );
    const [antrean] = await db.query(
      `SELECT a.nomor, a.status, p.kode, p.nama AS poli, d.nama AS dokter,
              DATE_FORMAT(a.tanggal, '%Y-%m-%d') AS tanggal
       FROM antrean a
       JOIN poli p ON p.id = a.poli_id
       LEFT JOIN dokter d ON d.poli_id = a.poli_id
       WHERE a.user_id = ?
       ORDER BY a.tanggal DESC, a.id DESC
       LIMIT 3`,
      [req.user.id]
    );
    res.json({
      nama: akun.name, email: akun.email, telepon: akun.telepon, peran: akun.role,
      status: akun.status, bergabung: akun.bergabung, punya_password: !!akun.punya_password, antrean,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat profil.' });
  }
});

// Ubah nama dan nomor telepon (email tidak bisa diubah)
app.post('/api/profil', harusLoginApi, async (req, res) => {
  try {
    const nama = String(req.body.nama || '').trim();
    const telepon = String(req.body.telepon || '').replace(/[\s-]/g, '');

    if (nama.length < 2 || nama.length > 100) {
      return res.status(400).json({ pesan: 'Nama lengkap wajib diisi (2 sampai 100 huruf).' });
    }
    if (telepon && !/^\+?\d{8,15}$/.test(telepon)) {
      return res.status(400).json({ pesan: 'Nomor telepon tidak valid. Contoh: 08123456789.' });
    }
    await db.query('UPDATE users SET name = ?, telepon = ? WHERE id = ?', [nama, telepon || null, req.user.id]);
    res.json({ pesan: 'Profil berhasil diperbarui.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menyimpan profil.' });
  }
});

// Ubah kata sandi (akun Google yang belum punya kata sandi boleh membuatnya)
app.post('/api/profil/password', harusLoginApi, batasi, async (req, res) => {
  try {
    const lama = String(req.body.lama || '');
    const baru = String(req.body.baru || '');
    const konfirmasi = String(req.body.konfirmasi || '');

    if (baru.length < 8 || Buffer.byteLength(baru) > 72) {
      return res.status(400).json({ pesan: 'Kata sandi baru harus 8 sampai 72 karakter.' });
    }
    if (baru !== konfirmasi) {
      return res.status(400).json({ pesan: 'Konfirmasi kata sandi tidak sama.' });
    }
    const sudahPunya = !!req.user.password_hash;
    if (sudahPunya) {
      const cocok = await bcrypt.compare(lama, req.user.password_hash);
      if (!cocok) return res.status(400).json({ pesan: 'Kata sandi saat ini salah.' });
      if (lama === baru) return res.status(400).json({ pesan: 'Kata sandi baru harus berbeda dari yang lama.' });
    }
    const hash = await bcrypt.hash(baru, 10);
    await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.user.id]);
    res.json({ pesan: sudahPunya ? 'Kata sandi berhasil diubah.' : 'Kata sandi berhasil dibuat.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menyimpan kata sandi.' });
  }
});

// Akun boleh ditutup kalau bukan admin dan tidak sedang dipanggil di klinik
async function alasanAkunTidakBisaDitutup(req) {
  if (req.user.role === 'admin') {
    return 'Akun admin tidak bisa dinonaktifkan atau dihapus dari halaman ini.';
  }
  const [sedang] = await db.query(
    `SELECT id FROM antrean WHERE user_id = ? AND tanggal = CURDATE() AND status = 'dipanggil'`,
    [req.user.id]
  );
  if (sedang.length > 0) {
    return 'Kamu sedang dipanggil di klinik. Selesaikan pemeriksaan dulu sebelum menutup akun.';
  }
  return null;
}

// Nonaktifkan akun sementara (tidak bisa masuk sampai diaktifkan kembali oleh petugas)
app.post('/api/akun/nonaktifkan', harusLoginApi, async (req, res) => {
  try {
    const alasan = await alasanAkunTidakBisaDitutup(req);
    if (alasan) return res.status(400).json({ pesan: alasan });

    await db.query(
      `UPDATE antrean SET status = 'batal' WHERE user_id = ? AND status IN ('menunggu','dilewati')`,
      [req.user.id]
    );
    await db.query(`UPDATE users SET status = 'nonaktif' WHERE id = ?`, [req.user.id]);
    req.logout((err) => {
      if (err) console.error(err);
      res.json({ redirect: '/login.html?error=nonaktif' });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menonaktifkan akun.' });
  }
});

// Hapus akun permanen. Riwayat antrean dipertahankan tanpa identitas (untuk statistik klinik).
app.post('/api/akun/hapus', harusLoginApi, async (req, res) => {
  try {
    const alasan = await alasanAkunTidakBisaDitutup(req);
    if (alasan) return res.status(400).json({ pesan: alasan });

    const id = req.user.id;
    const koneksi = await db.getConnection();
    try {
      await koneksi.beginTransaction();
      await koneksi.query(
        `UPDATE antrean SET status = 'batal' WHERE user_id = ? AND status IN ('menunggu','dilewati')`,
        [id]
      );
      await koneksi.query('UPDATE antrean SET user_id = NULL WHERE user_id = ?', [id]);
      await koneksi.query('DELETE FROM users WHERE id = ?', [id]);
      await koneksi.commit();
    } catch (err) {
      await koneksi.rollback();
      throw err;
    } finally {
      koneksi.release();
    }
    req.logout((err) => {
      if (err) console.error(err);
      res.json({ redirect: '/' });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menghapus akun.' });
  }
});

// ---------- Kelola pasien (admin) ----------

app.get('/admin/pasien', harusAdmin, (req, res) => {
  res.sendFile(__dirname + '/public/admin-pasien.html');
});

// Daftar pasien: cari nama/email/telepon, filter status, 10 per halaman
app.get('/api/admin/pasien', harusAdminApi, async (req, res) => {
  try {
    const cari = String(req.query.cari || '').trim().slice(0, 100);
    const status = ['aktif', 'nonaktif'].includes(req.query.status) ? req.query.status : null;
    const perHalaman = 10;
    const halaman = Math.max(parseInt(req.query.halaman, 10) || 1, 1);

    const kondisi = [`u.role = 'pasien'`];
    const nilai = [];
    if (status) {
      kondisi.push('u.status = ?');
      nilai.push(status);
    }
    if (cari) {
      const pola = '%' + cari.replace(/[\\%_]/g, '\\$&') + '%';
      kondisi.push('(u.name LIKE ? OR u.email LIKE ? OR u.telepon LIKE ?)');
      nilai.push(pola, pola, pola);
    }
    const where = kondisi.join(' AND ');

    const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM users u WHERE ${where}`, nilai);
    const [rows] = await db.query(
      `SELECT u.id, u.name AS nama, u.email, u.telepon, u.status,
              (u.google_id IS NOT NULL) AS via_google,
              (u.password_hash IS NOT NULL) AS via_email,
              DATE_FORMAT(u.created_at, '%Y-%m-%d') AS bergabung,
              (SELECT COUNT(*) FROM antrean a WHERE a.user_id = u.id) AS jumlah_antrean
       FROM users u
       WHERE ${where}
       ORDER BY u.created_at DESC, u.id DESC
       LIMIT ? OFFSET ?`,
      [...nilai, perHalaman, (halaman - 1) * perHalaman]
    );
    const [hitung] = await db.query(
      `SELECT status, COUNT(*) AS jumlah FROM users WHERE role = 'pasien' GROUP BY status`
    );
    const jumlah = { aktif: 0, nonaktif: 0 };
    hitung.forEach((h) => { jumlah[h.status] = h.jumlah; });

    res.json({
      total, halaman, per_halaman: perHalaman,
      jumlah: { semua: jumlah.aktif + jumlah.nonaktif, aktif: jumlah.aktif, nonaktif: jumlah.nonaktif },
      data: rows.map((r) => ({ ...r, via_google: !!r.via_google, via_email: !!r.via_email })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat daftar pasien.' });
  }
});

// Detail satu pasien + 5 antrean terakhir
app.get('/api/admin/pasien/:id', harusAdminApi, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [rows] = await db.query(
      `SELECT id, name AS nama, email, telepon, status,
              (google_id IS NOT NULL) AS via_google,
              (password_hash IS NOT NULL) AS via_email,
              DATE_FORMAT(created_at, '%Y-%m-%d') AS bergabung
       FROM users WHERE id = ? AND role = 'pasien'`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ pesan: 'Pasien tidak ditemukan.' });

    const [antrean] = await db.query(
      `SELECT a.nomor, a.status, p.kode, p.nama AS poli, DATE_FORMAT(a.tanggal, '%Y-%m-%d') AS tanggal
       FROM antrean a
       JOIN poli p ON p.id = a.poli_id
       WHERE a.user_id = ?
       ORDER BY a.tanggal DESC, a.id DESC
       LIMIT 5`,
      [id]
    );
    const [[{ jumlah }]] = await db.query('SELECT COUNT(*) AS jumlah FROM antrean WHERE user_id = ?', [id]);

    const p = rows[0];
    res.json({ ...p, via_google: !!p.via_google, via_email: !!p.via_email, jumlah_antrean: jumlah, antrean });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat detail pasien.' });
  }
});

// Aktifkan atau nonaktifkan akun pasien
app.post('/api/admin/pasien/:id/status', harusAdminApi, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const status = req.body.status;
    if (!['aktif', 'nonaktif'].includes(status)) {
      return res.status(400).json({ pesan: 'Status tidak valid.' });
    }
    const [ada] = await db.query(`SELECT id, name, status FROM users WHERE id = ? AND role = 'pasien'`, [id]);
    if (ada.length === 0) return res.status(404).json({ pesan: 'Pasien tidak ditemukan.' });
    if (ada[0].status === status) {
      return res.json({ pesan: 'Status akun sudah ' + status + '.', berubah: false });
    }

    if (status === 'nonaktif') {
      const [sedang] = await db.query(
        `SELECT id FROM antrean WHERE user_id = ? AND tanggal = CURDATE() AND status = 'dipanggil'`,
        [id]
      );
      if (sedang.length > 0) {
        return res.status(400).json({ pesan: 'Pasien sedang dipanggil di klinik. Selesaikan pemeriksaannya dulu.' });
      }
      await db.query(
        `UPDATE antrean SET status = 'batal' WHERE user_id = ? AND status IN ('menunggu','dilewati')`,
        [id]
      );
    }
    await db.query('UPDATE users SET status = ? WHERE id = ?', [status, id]);
    res.json({
      pesan: status === 'nonaktif'
        ? 'Akun ' + ada[0].name + ' dinonaktifkan.'
        : 'Akun ' + ada[0].name + ' diaktifkan kembali.',
      berubah: true,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal mengubah status akun.' });
  }
});

// ---------- Libur per tanggal (admin) ----------

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

function tanggalValid(teks) {
  if (!POLA_TANGGAL.test(teks)) return false;
  const d = new Date(teks + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === teks;
}

function daftarTanggal(dari, sampai) {
  const hasil = [];
  const akhir = new Date(sampai + 'T00:00:00Z');
  for (let d = new Date(dari + 'T00:00:00Z'); d <= akhir; d = new Date(d.getTime() + 86400000)) {
    hasil.push(d.toISOString().slice(0, 10));
  }
  return hasil;
}

// Daftar libur hari ini dan ke depan
app.get('/api/admin/libur', harusAdminApi, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT l.id, l.dokter_id, d.nama AS dokter, p.nama AS poli, p.kode,
              DATE_FORMAT(l.tanggal, '%Y-%m-%d') AS tanggal, l.alasan,
              COALESCE(u.name, 'Admin') AS oleh
       FROM libur_dokter l
       JOIN dokter d ON d.id = l.dokter_id
       JOIN poli p ON p.id = d.poli_id
       LEFT JOIN users u ON u.id = l.admin_id
       WHERE l.tanggal >= CURDATE() AND p.aktif = 1
       ORDER BY l.tanggal, p.kode
       LIMIT 500`
    );
    const [[{ hari_ini }]] = await db.query(`SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS hari_ini`);
    res.json({ hari_ini, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat daftar libur.' });
  }
});

// Tambah libur untuk satu dokter atau semua dokter, satu tanggal atau rentang tanggal
app.post('/api/admin/libur', harusAdminApi, async (req, res) => {
  try {
    const dari = String(req.body.dari || '');
    const sampai = String(req.body.sampai || req.body.dari || '');
    const alasan = String(req.body.alasan || '').trim().slice(0, 100);

    if (!tanggalValid(dari) || !tanggalValid(sampai)) {
      return res.status(400).json({ pesan: 'Tanggal tidak valid.' });
    }
    const [[{ hari_ini }]] = await db.query(`SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS hari_ini`);
    if (dari < hari_ini) {
      return res.status(400).json({ pesan: 'Tanggal mulai tidak boleh sebelum hari ini.' });
    }
    if (sampai < dari) {
      return res.status(400).json({ pesan: 'Tanggal selesai tidak boleh sebelum tanggal mulai.' });
    }
    const tanggal = daftarTanggal(dari, sampai);
    if (tanggal.length > 60) {
      return res.status(400).json({ pesan: 'Rentang libur maksimal 60 hari.' });
    }

    let dokter;
    if (req.body.dokter_id === 'semua') {
      [dokter] = await db.query(
        `SELECT d.id FROM dokter d JOIN poli p ON p.id = d.poli_id WHERE p.aktif = 1`
      );
    } else {
      [dokter] = await db.query(
        `SELECT d.id FROM dokter d JOIN poli p ON p.id = d.poli_id WHERE d.id = ? AND p.aktif = 1`,
        [parseInt(req.body.dokter_id, 10)]
      );
    }
    if (dokter.length === 0) return res.status(404).json({ pesan: 'Dokter tidak ditemukan.' });

    const baris = [];
    dokter.forEach((d) => tanggal.forEach((t) => baris.push([d.id, t, alasan || null, req.user.id])));
    const [hasil] = await db.query(
      'INSERT IGNORE INTO libur_dokter (dokter_id, tanggal, alasan, admin_id) VALUES ?',
      [baris]
    );
    if (hasil.affectedRows === 0) {
      return res.status(409).json({ pesan: 'Tanggal tersebut sudah tercatat libur.' });
    }

    for (const d of dokter) {
      await db.query(
        `INSERT INTO riwayat_jadwal (dokter_id, admin_id, jenis, detail) VALUES (?, ?, 'libur', ?)`,
        [d.id, req.user.id, JSON.stringify({ tindakan: 'tambah', dari, sampai, alasan: alasan || null })]
      );
    }

    // Kalau libur mencakup hari ini, beri tahu berapa antrean yang masih aktif
    let antreanAktif = 0;
    if (dari <= hari_ini && hari_ini <= sampai) {
      const [[{ jumlah }]] = await db.query(
        `SELECT COUNT(*) AS jumlah
         FROM antrean a
         JOIN dokter d ON d.poli_id = a.poli_id
         WHERE d.id IN (?) AND a.tanggal = CURDATE() AND a.status IN ('menunggu','dilewati','dipanggil')`,
        [dokter.map((d) => d.id)]
      );
      antreanAktif = jumlah;
    }
    res.json({ pesan: 'Libur berhasil ditambahkan.', ditambah: hasil.affectedRows, antrean_aktif: antreanAktif });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menyimpan libur.' });
  }
});

// Batalkan libur (hanya yang hari ini atau ke depan)
app.post('/api/admin/libur/hapus', harusAdminApi, async (req, res) => {
  try {
    const ids = Array.isArray(req.body.ids)
      ? req.body.ids.map((i) => parseInt(i, 10)).filter((i) => i > 0).slice(0, 200)
      : [];
    if (ids.length === 0) return res.status(400).json({ pesan: 'Tidak ada data yang dipilih.' });

    const [rows] = await db.query(
      `SELECT id, dokter_id, DATE_FORMAT(tanggal, '%Y-%m-%d') AS tanggal, alasan
       FROM libur_dokter WHERE id IN (?) AND tanggal >= CURDATE()`,
      [ids]
    );
    if (rows.length === 0) return res.status(404).json({ pesan: 'Data libur tidak ditemukan.' });

    await db.query('DELETE FROM libur_dokter WHERE id IN (?)', [rows.map((r) => r.id)]);

    // Satu catatan riwayat per dokter
    const perDokter = {};
    rows.forEach((r) => {
      const c = perDokter[r.dokter_id] || (perDokter[r.dokter_id] = { dari: r.tanggal, sampai: r.tanggal, alasan: r.alasan });
      if (r.tanggal < c.dari) c.dari = r.tanggal;
      if (r.tanggal > c.sampai) c.sampai = r.tanggal;
    });
    for (const dokterId of Object.keys(perDokter)) {
      const c = perDokter[dokterId];
      await db.query(
        `INSERT INTO riwayat_jadwal (dokter_id, admin_id, jenis, detail) VALUES (?, ?, 'libur', ?)`,
        [dokterId, req.user.id, JSON.stringify({ tindakan: 'hapus', dari: c.dari, sampai: c.sampai, alasan: c.alasan })]
      );
    }
    res.json({ pesan: 'Libur dibatalkan.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal membatalkan libur.' });
  }
});

// ---------- Poli & dokter (admin) ----------

app.get('/admin/poli', harusAdmin, (req, res) => {
  res.sendFile(__dirname + '/public/admin-poli.html');
});

// Semua poli (termasuk yang diarsipkan) beserta dokternya
app.get('/api/admin/poli', harusAdminApi, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.id, p.kode, p.nama, p.aktif, d.id AS dokter_id, d.nama AS dokter, d.kuota,
              (SELECT COUNT(*) FROM antrean a WHERE a.poli_id = p.id) AS jumlah_antrean
       FROM poli p
       LEFT JOIN dokter d ON d.poli_id = p.id
       ORDER BY p.aktif DESC, p.kode`
    );
    res.json(rows.map((r) => ({ ...r, aktif: !!r.aktif })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal memuat daftar poli.' });
  }
});

// Tambah poli baru sekaligus dokternya dan jadwal awalnya
app.post('/api/admin/poli', harusAdminApi, async (req, res) => {
  try {
    const nama = String(req.body.nama || '').trim();
    const kode = String(req.body.kode || '').trim().toUpperCase();
    const dokter = String(req.body.dokter || '').trim();
    const mulai = String(req.body.jam_mulai || '');
    const selesai = String(req.body.jam_selesai || '');
    const kuota = Number(req.body.kuota);
    const hari = Array.isArray(req.body.hari)
      ? [...new Set(req.body.hari.map(Number))].filter((h) => Number.isInteger(h) && h >= 1 && h <= 6)
      : [];

    if (nama.length < 2 || nama.length > 50) {
      return res.status(400).json({ pesan: 'Nama poli wajib diisi (2 sampai 50 huruf).' });
    }
    if (!/^[A-Z]$/.test(kode)) {
      return res.status(400).json({ pesan: 'Kode poli harus satu huruf (A sampai Z).' });
    }
    if (dokter.length < 2 || dokter.length > 100) {
      return res.status(400).json({ pesan: 'Nama dokter wajib diisi (2 sampai 100 huruf).' });
    }
    if (!POLA_JAM.test(mulai) || !POLA_JAM.test(selesai)) {
      return res.status(400).json({ pesan: 'Format jam tidak valid.' });
    }
    if (mulai >= selesai) {
      return res.status(400).json({ pesan: 'Jam selesai harus lebih besar dari jam mulai.' });
    }
    if (hari.length === 0) {
      return res.status(400).json({ pesan: 'Pilih minimal satu hari praktik.' });
    }
    if (!Number.isInteger(kuota) || kuota < 1 || kuota > 500) {
      return res.status(400).json({ pesan: 'Kuota harus angka bulat antara 1 dan 500.' });
    }

    const [kembar] = await db.query('SELECT id FROM poli WHERE kode = ?', [kode]);
    if (kembar.length > 0) {
      return res.status(409).json({ pesan: 'Kode ' + kode + ' sudah dipakai poli lain.' });
    }

    const koneksi = await db.getConnection();
    try {
      await koneksi.beginTransaction();
      const [p] = await koneksi.query('INSERT INTO poli (nama, kode, aktif) VALUES (?, ?, 1)', [nama, kode]);
      const [d] = await koneksi.query(
        'INSERT INTO dokter (poli_id, nama, jam_mulai, jam_selesai, kuota, libur) VALUES (?, ?, ?, ?, ?, 0)',
        [p.insertId, dokter, mulai + ':00', selesai + ':00', kuota]
      );
      const baris = [];
      for (let h = 1; h <= 6; h++) {
        const buka = hari.includes(h);
        baris.push([d.insertId, h, buka ? mulai + ':00' : null, buka ? selesai + ':00' : null]);
      }
      await koneksi.query('INSERT INTO jadwal_dokter (dokter_id, hari, jam_mulai, jam_selesai) VALUES ?', [baris]);
      await koneksi.query(
        `INSERT INTO riwayat_jadwal (dokter_id, admin_id, jenis, detail) VALUES (?, ?, 'poli', ?)`,
        [d.insertId, req.user.id, JSON.stringify({ tindakan: 'tambah', poli: nama, dokter })]
      );
      await koneksi.commit();
    } catch (err) {
      await koneksi.rollback();
      throw err;
    } finally {
      koneksi.release();
    }
    res.json({ pesan: 'Poli ' + nama + ' berhasil ditambahkan.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ pesan: 'Kode poli sudah dipakai poli lain.' });
    }
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menambahkan poli.' });
  }
});

// Ubah nama poli dan nama dokter (kode poli tidak bisa diubah)
app.post('/api/admin/poli/:id', harusAdminApi, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const nama = String(req.body.nama || '').trim();
    const dokter = String(req.body.dokter || '').trim();
    if (nama.length < 2 || nama.length > 50) {
      return res.status(400).json({ pesan: 'Nama poli wajib diisi (2 sampai 50 huruf).' });
    }
    if (dokter.length < 2 || dokter.length > 100) {
      return res.status(400).json({ pesan: 'Nama dokter wajib diisi (2 sampai 100 huruf).' });
    }

    const [rows] = await db.query(
      `SELECT p.nama AS poli, d.id AS dokter_id, d.nama AS dokter
       FROM poli p LEFT JOIN dokter d ON d.poli_id = p.id WHERE p.id = ?`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ pesan: 'Poli tidak ditemukan.' });
    const lama = rows[0];

    if (lama.poli === nama && lama.dokter === dokter) {
      return res.json({ pesan: 'Tidak ada perubahan.', berubah: false });
    }
    await db.query('UPDATE poli SET nama = ? WHERE id = ?', [nama, id]);
    if (lama.dokter_id) {
      await db.query('UPDATE dokter SET nama = ? WHERE id = ?', [dokter, lama.dokter_id]);
      await db.query(
        `INSERT INTO riwayat_jadwal (dokter_id, admin_id, jenis, detail) VALUES (?, ?, 'poli', ?)`,
        [lama.dokter_id, req.user.id, JSON.stringify({
          tindakan: 'ubah',
          sebelum: { poli: lama.poli, dokter: lama.dokter },
          sesudah: { poli: nama, dokter },
        })]
      );
    }
    res.json({ pesan: 'Perubahan disimpan.', berubah: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menyimpan perubahan.' });
  }
});

// Hapus poli. Kalau sudah punya riwayat antrean, poli diarsipkan (disembunyikan), bukan dihapus.
app.post('/api/admin/poli/:id/hapus', harusAdminApi, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [rows] = await db.query(
      `SELECT p.nama AS poli, d.id AS dokter_id
       FROM poli p LEFT JOIN dokter d ON d.poli_id = p.id WHERE p.id = ?`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ pesan: 'Poli tidak ditemukan.' });
    const { poli, dokter_id } = rows[0];

    const [[{ aktif }]] = await db.query(
      `SELECT COUNT(*) AS aktif FROM antrean
       WHERE poli_id = ? AND tanggal = CURDATE() AND status IN ('menunggu','dilewati','dipanggil')`,
      [id]
    );
    if (aktif > 0) {
      return res.status(400).json({ pesan: 'Masih ada ' + aktif + ' antrean aktif hari ini di poli ini. Selesaikan atau batalkan dulu.' });
    }

    const [[{ jumlah }]] = await db.query('SELECT COUNT(*) AS jumlah FROM antrean WHERE poli_id = ?', [id]);
    if (jumlah > 0) {
      await db.query('UPDATE poli SET aktif = 0 WHERE id = ?', [id]);
      if (dokter_id) {
        await db.query(
          `INSERT INTO riwayat_jadwal (dokter_id, admin_id, jenis, detail) VALUES (?, ?, 'poli', ?)`,
          [dokter_id, req.user.id, JSON.stringify({ tindakan: 'arsip', poli })]
        );
      }
      return res.json({
        tindakan: 'arsip',
        pesan: 'Poli ' + poli + ' diarsipkan karena sudah punya riwayat antrean. Bisa diaktifkan kembali kapan saja.',
      });
    }

    const koneksi = await db.getConnection();
    try {
      await koneksi.beginTransaction();
      await koneksi.query('DELETE FROM dokter WHERE poli_id = ?', [id]);
      await koneksi.query('DELETE FROM poli WHERE id = ?', [id]);
      await koneksi.commit();
    } catch (err) {
      await koneksi.rollback();
      throw err;
    } finally {
      koneksi.release();
    }
    res.json({ tindakan: 'hapus', pesan: 'Poli ' + poli + ' dihapus permanen.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal menghapus poli.' });
  }
});

// Aktifkan kembali poli yang diarsipkan
app.post('/api/admin/poli/:id/aktifkan', harusAdminApi, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [rows] = await db.query(
      `SELECT p.nama AS poli, d.id AS dokter_id
       FROM poli p LEFT JOIN dokter d ON d.poli_id = p.id WHERE p.id = ?`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ pesan: 'Poli tidak ditemukan.' });

    await db.query('UPDATE poli SET aktif = 1 WHERE id = ?', [id]);
    if (rows[0].dokter_id) {
      await db.query(
        `INSERT INTO riwayat_jadwal (dokter_id, admin_id, jenis, detail) VALUES (?, ?, 'poli', ?)`,
        [rows[0].dokter_id, req.user.id, JSON.stringify({ tindakan: 'aktif', poli: rows[0].poli })]
      );
    }
    res.json({ pesan: 'Poli ' + rows[0].poli + ' diaktifkan kembali.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Gagal mengaktifkan poli.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`MedQ jalan di http://localhost:${PORT}`));
