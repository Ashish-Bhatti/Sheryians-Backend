export default function LoginPage() {
  const googleLoginFailed = new URLSearchParams(window.location.search).has('error')

  return (
    <main className="relative flex h-full w-full items-center justify-center overflow-hidden px-6"
      style={{ background: '#070b14' }}>
      <div className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(rgba(34,211,238,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(34,211,238,0.03) 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px'
        }} />
      <section className="relative z-10 flex w-full max-w-sm flex-col items-center rounded-2xl p-8 text-center"
        style={{ background: '#0d1424', border: '1px solid #1e2d45' }}>
        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-xl"
          style={{
            background: 'linear-gradient(135deg, rgba(34,211,238,0.2), rgba(8,145,178,0.1))',
            border: '1px solid rgba(34,211,238,0.3)'
          }}>
          <svg width="26" height="26" viewBox="0 0 40 40" fill="none" aria-hidden="true">
            <rect x="4" y="4" width="14" height="14" rx="2" fill="#22d3ee" />
            <rect x="22" y="4" width="14" height="14" rx="2" fill="#22d3ee" opacity="0.45" />
            <rect x="4" y="22" width="14" height="14" rx="2" fill="#22d3ee" opacity="0.45" />
            <rect x="22" y="22" width="14" height="14" rx="2" fill="#22d3ee" />
          </svg>
        </div>
        <h1 className="text-2xl font-semibold" style={{ color: '#e2e8f0' }}>Welcome to Sandbox IDE</h1>
        <p className="mt-2 text-sm" style={{ color: '#64748b' }}>
          Sign in to access your projects and coding workspace.
        </p>
        {googleLoginFailed && (
          <p className="mt-5 text-sm" role="alert" style={{ color: '#fca5a5' }}>
            Google sign-in could not be completed. Please try again.
          </p>
        )}
        <a href="/api/auth/google"
          className="mt-7 flex w-full items-center justify-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors"
          style={{
            background: '#f8fafc',
            color: '#0f172a',
            textDecoration: 'none'
          }}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 38.05 46.98 31.9 46.98 24.55Z" />
            <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.75-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.9 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
          </svg>
          Continue with Google
        </a>
      </section>
    </main>
  )
}
