import SiteHeader from '../components/SiteHeader.jsx';
import Hero from '../components/Hero.jsx';
import HowItWorks from '../components/HowItWorks.jsx';
import QueueCheck from '../components/QueueCheck.jsx';
import QueueBoard from '../components/QueueBoard.jsx';
import Faq from '../components/Faq.jsx';
import CtaBand from '../components/CtaBand.jsx';
import SiteFooter from '../components/SiteFooter.jsx';

// Halaman publik (pasien).
export default function LandingPage() {
  return (
    <>
      <a className="skip-link" href="#konten">Lewati ke konten</a>
      <SiteHeader />
      <main id="konten">
        <Hero />
        <HowItWorks />
        <QueueCheck />
        <QueueBoard />
        <Faq />
        <CtaBand />
      </main>
      <SiteFooter />
    </>
  );
}
