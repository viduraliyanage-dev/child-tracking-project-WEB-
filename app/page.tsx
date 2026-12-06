import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { Baby, Bus, Heart, MapPinned, ShieldCheck, Clock, Phone, ChevronRight, MapPin, GraduationCap } from "@/components/icons";

export default function Home() {
  const downloadUrl = process.env.NEXT_PUBLIC_APP_DOWNLOAD_URL?.trim();
  const downloadHref = downloadUrl || "https://example.com/";
  return <>
    <SiteHeader />
    <main>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Safe little journeys</span>
          <h1>Stay close,<br /><em>every mile.</em></h1>
          <p>A calmer school run starts here. Thoughtful nursery care and safe transport keep your little one&apos;s journey in sight.</p>
          <div className="hero-actions">
            <Link className="btn primary" href="/login?role=parent">Open parent portal <ChevronRight /></Link>
            <Link className="btn ghost" href="/track-system"><MapPinned /> Track the nursery bus</Link>
          </div>
          <div className="trust"><span><ShieldCheck /> Safe handovers</span><span><Heart /> Thoughtful care</span><span><Bus /> Connected journeys</span></div>
        </div>
        <div className="journey-art" aria-label="Illustration of a child's journey to nursery">
          <div className="art-heading"><span><ShieldCheck /> A little peace of mind.</span><span className="pill">Journey preview</span></div>
          <div className="art-sun" />
          <svg className="art-route" viewBox="0 0 480 213" role="img" aria-label="School bus following the nursery route">
            <path className="road" d="M-10 157 Q100 32 235 112 T490 50" />
            <path className="path" d="M-10 157 Q100 32 235 112 T490 50" />
            <rect className="bus-tile" x="170" y="43" width="108" height="105" rx="28" transform="rotate(-5 224 95)" />
            <g className="bus-line"><rect x="196" y="60" width="56" height="68" rx="12" /><path d="M196 92h56M214 60v32M234 60v32M203 128v7M245 128v7" /><circle cx="209" cy="111" r="3" /><circle cx="239" cy="111" r="3" /></g>
            <circle cx="77" cy="114" r="23" fill="white" /><path d="M77 98a9 9 0 0 1 9 9c0 8-9 16-9 16s-9-8-9-16a9 9 0 0 1 9-9Z" fill="none" stroke="#EF8965" strokeWidth="3" />
          </svg>
          <div className="journey-preview">
            <div className="preview-person"><span className="avatar">A</span><div><b>A little journey</b><small>Home to nursery, together.</small></div><span className="pill green"><ShieldCheck size={12} /> In safe hands</span></div>
            <div className="preview-route"><span>Nugegoda</span><ChevronRight /><span>Ilama Preschool</span><GraduationCap /></div>
          </div>
        </div>
      </section>
      <section className="home-shortcuts" aria-labelledby="home-shortcuts-title">
        <div className="home-shortcuts-heading">
          <span className="eyebrow">Quick access</span>
          <h2 id="home-shortcuts-title">Your day, a little easier.</h2>
          <p>Choose where you&apos;d like to go.</p>
        </div>
        <div className="home-shortcuts-grid">
          <Link className="home-shortcut" href="/login?role=parent">
            <span className="home-shortcut-icon"><Heart aria-hidden="true" /></span>
            <span className="home-shortcut-copy"><strong>Parent portal</strong><span>View your child&apos;s nursery updates.</span></span>
            <ChevronRight className="home-shortcut-arrow" aria-hidden="true" />
          </Link>
          <Link className="home-shortcut" href="/login?role=teacher">
            <span className="home-shortcut-icon"><GraduationCap aria-hidden="true" /></span>
            <span className="home-shortcut-copy"><strong>Teacher portal</strong><span>Manage attendance and classroom records.</span></span>
            <ChevronRight className="home-shortcut-arrow" aria-hidden="true" />
          </Link>
          <Link className="home-shortcut" href="/track-system">
            <span className="home-shortcut-icon"><Bus aria-hidden="true" /></span>
            <span className="home-shortcut-copy"><strong>Bus tracking</strong><span>Follow your little one&apos;s journey.</span></span>
            <ChevronRight className="home-shortcut-arrow" aria-hidden="true" />
          </Link>
        </div>
      </section>
      <section id="programs" className="section">
        <div className="section-title"><span>Care for every little moment</span><h2>Happy days. Calmer journeys.</h2><p>Thoughtful care, playful learning and peace of mind, together in one happy place.</p></div>
        <div className="feature-grid">
          <article className="feature coral"><Baby /><h3>Playful learning</h3><p>Creative activities that build confidence, curiosity and a lifelong love for learning.</p></article>
          <article className="feature yellow"><Heart /><h3>A familiar kind of care</h3><p>A kind, attentive team that knows and celebrates every little personality.</p></article>
          <article className="feature green"><ShieldCheck /><h3>Safe little journeys</h3><p>Connected transport and clear boarding updates help parents follow the school run.</p></article>
          <article className="feature blue"><MapPinned /><h3>All their routes, together</h3><p>See your children, assigned drivers and nursery routes in your parent portal.</p></article>
        </div>
      </section>
      <section id="about" className="track-promo">
        <div><span className="eyebrow light">Your daily peace of mind</span><h2>Every little journey,<br />closer to you.</h2><p>From the first pickup to the nursery door, follow the bus location and find your child&apos;s driver and route details in one place.</p><Link className="btn white" href="/track-system">Open bus tracking <ChevronRight /></Link></div>
        <div className="phone" aria-label="Illustrative mobile tracking preview"><div className="phone-top" /><small>Ilama Preschool · Parent portal</small><b>Your little journey, in sight.</b><div className="mini-map"><span className="route-line" /><i><MapPin /></i><strong><Bus /></strong><em><GraduationCap /></em></div><div className="eta"><Clock /> Bus & nursery <b>Journey preview</b></div></div>
      </section>
      <section id="download-app" className="section app-download"><div><span className="eyebrow">Ilama on your phone</span><h2>Download app</h2><p>Follow your child&apos;s nursery journey, view fees and attendance, and stay connected wherever you are.</p></div><div>{!downloadUrl ? <><span className="pill">Demo download link</span><p>The app download will be available here soon. Try the demo link for now.</p></> : null}<a className="btn primary" href={downloadHref} target="_blank" rel="noopener noreferrer">Download app <ChevronRight /></a></div></section>
      <section className="cta"><div><span>Come say hello</span><h2>A little peace of mind starts here.</h2></div><div><a className="btn primary" href="tel:+94112345678"><Phone /> Book a visit</a><p>Mon–Fri · 7:00 AM–5:30 PM</p></div></section>
    </main>
    <footer><Link href="/" className="brand"><span className="brand-mark"><Bus /></span><span>Ilama <b>Preschool</b><small>Nursery & Childcare</small></span></Link><p>Growing kind hearts and curious minds since 2016.</p><span>© 2026 Ilama Preschool</span></footer>
  </>;
}
