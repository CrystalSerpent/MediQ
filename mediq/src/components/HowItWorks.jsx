import './HowItWorks.css';

const steps = [
  {
    title: 'Masuk dan isi data',
    body: 'Masuk dengan akun Google. NIK dan nomor HP cukup diisi sekali.',
  },
  {
    title: 'Pilih tanggal dan poli',
    body: 'Lihat dokter yang bertugas dan sisa kuota di tanggal itu, sampai 30 hari ke depan.',
  },
  {
    title: 'Terima tiket',
    body: <>Nomor antrean seperti <strong>A-015</strong> langsung muncul, lengkap dengan poli, tanggal, dan kode booking.</>,
  },
  {
    title: 'Pantau, lalu berangkat',
    body: 'Lihat nomor yang sedang dipanggil dan urutanmu dari HP. Setelah tiba, check-in di loket.',
  },
];

export default function HowItWorks() {
  return (
    <section className="section" id="cara-kerja" aria-labelledby="judul-cara-kerja">
      <div className="container">
        <header className="section__head">
          <h2 className="section__title" id="judul-cara-kerja">Cara kerja MediQ</h2>
          <p className="section__intro">
            Empat langkah dari rumah sampai ruang periksa. Kamu cukup datang saat giliranmu sudah dekat.
          </p>
        </header>

        <ol className="steps">
          {steps.map((step, i) => (
            <li className="steps__item" key={step.title}>
              <span className="steps__num" aria-hidden="true">{i + 1}</span>
              <h3 className="steps__title">{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
