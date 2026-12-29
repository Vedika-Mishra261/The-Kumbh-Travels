import { Link } from 'react-router-dom';

export default function SimplePage({ title, description }) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">THE Kumbh Travels</p>
      <h1 className="mt-2 font-display text-4xl font-bold text-navy">{title}</h1>
      <p className="mt-4 max-w-2xl text-navy/70 leading-7">{description}</p>
      <div className="mt-8 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
        <p className="text-sm text-navy/70">This page is scaffolded in Module 1. Functional features will be implemented in the next modules.</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-saffron hover:text-navy">Back to home</Link>
      </div>
    </div>
  );
}
