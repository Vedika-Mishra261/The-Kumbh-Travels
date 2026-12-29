export default function Footer() {
  return (
    <footer className="border-t border-navy/10 bg-navy text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <div className="font-display text-2xl font-bold">THE Kumbh Travels</div>
          <p className="mt-3 max-w-sm text-sm leading-6 text-white/75">Thoughtfully planned pilgrimage travel, stays, and transport for a peaceful journey to Prayagraj and sacred destinations.</p>
        </div>
        <div>
          <div className="text-sm font-semibold tracking-wide text-gold uppercase">Contact (Placeholders)</div>
          <div className="mt-3 space-y-2 text-sm text-white/80">
            <p>Phone: +91-XXXXXXXXXX</p>
            <p>Email: support@thekumbhtravels.example</p>
            <p>Prayagraj, Uttar Pradesh, India</p>
          </div>
        </div>
        <div>
          <div className="text-sm font-semibold tracking-wide text-gold uppercase">Trust & Safety</div>
          <p className="mt-3 text-sm leading-6 text-white/75">Secure payments, transparent pricing, and verified booking confirmations. We do not claim official government affiliation.</p>
        </div>
      </div>
      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-white/60">© {new Date().getFullYear()} THE Kumbh Travels. All rights reserved.</div>
    </footer>
  );
}
