export function MaintenanceScreen() {
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL!

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes m-gradient { 0%,100%{background-position:0% 50%} 50%{background-position:100% 50%} }
            @keyframes m-float1 { 0%,100%{transform:translateY(0) scale(1)} 50%{transform:translateY(-30px) scale(1.05)} }
            @keyframes m-float2 { 0%,100%{transform:translateY(0) rotate(0deg)} 50%{transform:translateY(20px) rotate(8deg)} }
            @keyframes m-float3 { 0%,100%{transform:translate(0,0)} 50%{transform:translate(-15px,-20px)} }
            @keyframes m-fadeUp { from{opacity:0;transform:translateY(30px)} to{opacity:1;transform:translateY(0)} }
            @keyframes m-pulse { 0%,100%{box-shadow:0 0 0 0 rgba(0,77,77,0.4)} 50%{box-shadow:0 0 0 16px rgba(0,77,77,0)} }
            @keyframes m-spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
            @keyframes m-shimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
            @keyframes m-progress { 0%{width:0} 50%{width:70%} 100%{width:100%} }
            @keyframes m-dot { 0%,80%,100%{opacity:.3;transform:scale(.8)} 40%{opacity:1;transform:scale(1)} }
            .m-bg{background:linear-gradient(135deg,#003838,#004d4d,#00787a,#26878e,#004d4d);background-size:400% 400%;animation:m-gradient 12s ease infinite}
            .m-orb{position:absolute;border-radius:50%;filter:blur(1px)}
            .m-card{animation:m-fadeUp .8s cubic-bezier(.16,1,.3,1) both}
            .m-icon-wrap{animation:m-pulse 2.5s ease-in-out infinite}
            .m-gear{animation:m-spin 6s linear infinite;display:inline-block}
            .m-bar-track{height:4px;background:rgba(0,77,77,0.1);border-radius:99px;overflow:hidden;margin-top:1rem}
            .m-bar-fill{height:100%;border-radius:99px;background:linear-gradient(90deg,#f4b400,#004d4d,#26878e);background-size:200% 100%;animation:m-shimmer 2s linear infinite,m-progress 4s ease-in-out infinite alternate}
            .m-dot1,.m-dot2,.m-dot3{display:inline-block;width:6px;height:6px;border-radius:50%;background:#004d4d;margin:0 2px;animation:m-dot 1.4s ease-in-out infinite}
            .m-dot2{animation-delay:.2s}
            .m-dot3{animation-delay:.4s}
          `,
        }}
      />
      <div
        className="m-bg"
        style={{
          margin: 0,
          fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",sans-serif',
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem',
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
        }}
      >
        {/* Animated floating orbs */}
        <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0 }}>
          <div className="m-orb" style={{ width: 420, height: 420, top: '-8%', left: '-8%', background: 'radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%)', animation: 'm-float1 8s ease-in-out infinite' }} />
          <div className="m-orb" style={{ width: 320, height: 320, bottom: '-6%', right: '-4%', background: 'radial-gradient(circle, rgba(244,180,0,0.08) 0%, transparent 70%)', animation: 'm-float2 10s ease-in-out infinite' }} />
          <div className="m-orb" style={{ width: 200, height: 200, top: '35%', right: '8%', background: 'radial-gradient(circle, rgba(255,255,255,0.07) 0%, transparent 70%)', animation: 'm-float3 7s ease-in-out infinite' }} />
          <div className="m-orb" style={{ width: 150, height: 150, top: '15%', left: '18%', background: 'radial-gradient(circle, rgba(244,180,0,0.06) 0%, transparent 70%)', animation: 'm-float1 9s ease-in-out infinite 1s' }} />
          <div className="m-orb" style={{ width: 100, height: 100, bottom: '20%', left: '10%', background: 'radial-gradient(circle, rgba(255,255,255,0.05) 0%, transparent 70%)', animation: 'm-float2 6s ease-in-out infinite 0.5s' }} />
        </div>

        {/* Card */}
        <div
          className="m-card"
          style={{
            position: 'relative',
            zIndex: 1,
            background: 'rgba(255,255,255,0.97)',
            borderRadius: 24,
            boxShadow: '0 30px 80px rgba(0,0,0,0.3), 0 0 0 1px rgba(255,255,255,0.2)',
            maxWidth: 520,
            width: '100%',
            overflow: 'hidden',
            backdropFilter: 'blur(20px)',
          }}
        >
          {/* Animated top accent bar */}
          <div style={{ height: 4, background: 'linear-gradient(90deg, #f4b400, #004d4d, #26878e, #f4b400)', backgroundSize: '200% 100%', animation: 'm-shimmer 3s linear infinite' }} />

          <div style={{ padding: '2.5rem 2.5rem 2rem', textAlign: 'center' }}>
            {/* Pulsing icon */}
            <div
              className="m-icon-wrap"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 80,
                height: 80,
                borderRadius: 20,
                background: 'linear-gradient(135deg, #004d4d, #26878e)',
                marginBottom: '1.5rem',
              }}
            >
              <span className="m-gear" style={{ lineHeight: 0 }}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" opacity="0" />
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                </svg>
              </span>
            </div>

            {/* Heading */}
            <h1 style={{ margin: '0 0 0.5rem', fontSize: 'clamp(1.5rem, 4vw, 1.85rem)', fontWeight: 800, color: '#004d4d', letterSpacing: '-0.03em', lineHeight: 1.2 }}>
              We&apos;ll Be Back Soon!
            </h1>

            <p style={{ margin: '0 0 0.25rem', color: '#5a7374', fontSize: '1rem', lineHeight: 1.7, maxWidth: 400, marginLeft: 'auto', marginRight: 'auto' }}>
              Our team is working hard to bring you an even better experience.
              Hang tight — it won&apos;t take long.
            </p>

            {/* Animated dots */}
            <div style={{ margin: '0.75rem 0 1.25rem' }}>
              <span className="m-dot1" />
              <span className="m-dot2" />
              <span className="m-dot3" />
            </div>

            {/* Progress bar */}
            <div style={{ maxWidth: 280, margin: '0 auto' }}>
              <div style={{ display: 'flex', justifyContent: 'center', fontSize: '0.72rem', color: '#8ba8a9', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <span>Maintenance in progress</span>
              </div>
              <div className="m-bar-track">
                <div className="m-bar-fill" />
              </div>
            </div>
          </div>

          {/* Divider */}
          <hr style={{ border: 'none', borderTop: '1px solid #e8f0f0', margin: 0 }} />

          {/* Contact */}
          <div style={{ padding: '1.25rem 2.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', color: '#5a7374', fontSize: '0.85rem' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#26878e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="16" x="2" y="4" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
            <span>
              Need help?{' '}
              <a href={`mailto:${contactEmail}`} style={{ color: '#004d4d', fontWeight: 700, textDecoration: 'none', borderBottom: '1px dashed #26878e' }}>
                {contactEmail}
              </a>
            </span>
          </div>

          {/* Brand strip */}
          <div style={{ background: '#f4f9f9', borderTop: '1px solid #e8f0f0', padding: '0.75rem 2.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.78rem', color: '#26878e', fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              SPL Education &amp; Training
            </span>
            <span style={{ fontSize: '0.72rem', color: '#8ba8a9' }}>© {new Date().getFullYear()}</span>
          </div>
        </div>
      </div>
    </>
  )
}
