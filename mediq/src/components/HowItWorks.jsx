import './HowItWorks.css';

const steps = [
  {
    title: 'Pilih poli, dokter, dan jadwal',
    body: 'Lihat dokter yang praktik hari ini beserta sisa kuotanya.',
  },
  {
    title: 'Isi data diri',
    body: 'NIK atau No. RM, nama, dan nomor WhatsApp. Tidak perlu antre di loket.',
  },
  {
    title: 'Terima tiket',
    body: <>Nomor antrian seperti <strong>A-015</strong> langsung muncul, lengkap dengan poli, dokter, dan jamnya.</>,
  },
  {
    title: 'Pantau, lalu berangkat',
    body: 'Lihat nomor yang sedang dipanggil dan sisa antrian dari HP. Berangkat saat giliranmu sudah dekat.',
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
